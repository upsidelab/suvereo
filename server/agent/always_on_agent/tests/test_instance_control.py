import pytest
from model_bakery import baker
from rest_framework.test import APIClient

from account.authorization import PERMISSIONS
from account.models import User
from account.tests.helpers import assign_role, client_for, grant, make_role
from agent.always_on_agent.services import AlwaysOnAgentService
from agent.always_on_agent.tasks import process_inbox_queue_task
from agent.models import AlwaysOnAgentEvent, AlwaysOnAgentInstance
from catalog.models import DataSet

Status = AlwaysOnAgentInstance.Status
VIEW_ALL = PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.VIEW_ALL
MANAGE_ALL = PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.MANAGE_ALL
MANAGE = PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.MANAGE
ACTIONS = ["pause", "resume", "terminate"]


def control(client, instance, action):
    return client.post(f"/api/always-on-agent-instances/{instance.pk}/{action}/")


def status_of(instance):
    instance.refresh_from_db()
    return instance.status


@pytest.fixture
def push_events_permission(user):
    grant(user, PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.PUSH_EVENTS)


@pytest.fixture
def woken(monkeypatch):
    calls = []
    monkeypatch.setattr(process_inbox_queue_task, "delay", calls.append)
    return calls


@pytest.mark.django_db
class TestOwnerControls:
    @pytest.fixture(autouse=True)
    def owner_holds_manage(self, user):
        grant(user, MANAGE)

    def test_pause_then_resume_then_terminate(self, api_client, instance):
        assert control(api_client, instance, "pause").data["status"] == "paused"
        assert status_of(instance) == Status.PAUSED
        assert control(api_client, instance, "resume").data["status"] == "running"
        assert control(api_client, instance, "terminate").data["status"] == "terminated"
        assert status_of(instance) == Status.TERMINATED

    def test_terminating_a_paused_instance(self, api_client, instance):
        control(api_client, instance, "pause")
        assert control(api_client, instance, "terminate").status_code == 200

    @pytest.mark.parametrize(
        ("action", "from_status"),
        [
            ("pause", Status.PAUSED),
            ("pause", Status.TERMINATED),
            ("resume", Status.RUNNING),
            ("resume", Status.TERMINATED),
            ("terminate", Status.TERMINATED),
        ],
    )
    def test_transition_not_allowed_from_status_gets_409(self, api_client, instance, action, from_status):
        AlwaysOnAgentInstance.objects.filter(pk=instance.pk).update(status=from_status)
        assert control(api_client, instance, action).status_code == 409
        assert status_of(instance) == from_status

    def test_paused_instance_still_queues_events_without_waking(
        self, api_client, instance, woken, push_events_permission
    ):
        control(api_client, instance, "pause")
        body = {"type": "order.created", "input": {"order_id": 1}}
        response = api_client.post(f"/api/always-on-agent-instances/{instance.pk}/events/", body, format="json")
        assert response.status_code == 202
        assert instance.events.filter(status=AlwaysOnAgentEvent.Status.PENDING).count() == 1
        assert woken == []

    def test_resume_wakes_the_instance_when_events_are_waiting(
        self, api_client, instance, woken, django_capture_on_commit_callbacks
    ):
        control(api_client, instance, "pause")
        baker.make(AlwaysOnAgentEvent, instance=instance)
        with django_capture_on_commit_callbacks(execute=True):
            control(api_client, instance, "resume")
        assert woken == [instance.pk]

    def test_resume_of_an_empty_inbox_wakes_nothing(
        self, api_client, instance, woken, django_capture_on_commit_callbacks
    ):
        control(api_client, instance, "pause")
        with django_capture_on_commit_callbacks(execute=True):
            control(api_client, instance, "resume")
        assert woken == []

    def test_terminate_keeps_every_event(self, api_client, instance):
        events = [
            baker.make(AlwaysOnAgentEvent, instance=instance, status=status) for status in AlwaysOnAgentEvent.Status
        ]
        control(api_client, instance, "terminate")
        assert set(instance.events.values_list("pk", flat=True)) == {event.pk for event in events}

    def test_terminated_instance_rejects_new_events_and_stays_readable(
        self, api_client, instance, push_events_permission
    ):
        control(api_client, instance, "terminate")
        body = {"type": "order.created", "input": {"order_id": 1}}
        events_url = f"/api/always-on-agent-instances/{instance.pk}/events/"
        assert api_client.post(events_url, body, format="json").status_code == 409
        assert api_client.get(events_url).status_code == 200
        assert api_client.get(f"/api/always-on-agent-instances/{instance.pk}/").data["status"] == "terminated"


@pytest.mark.django_db
class TestWhoCanControl:
    @pytest.fixture
    def member_with(self, data_set):
        def make(*codenames):
            member = baker.make(User)
            assign_role(member, data_set, make_role(f"member-role-{len(codenames)}-{member.pk}", *codenames))
            return client_for(member)

        return make

    @pytest.mark.parametrize("action", ACTIONS)
    def test_stranger_gets_404(self, instance, action):
        assert control(client_for(baker.make(User)), instance, action).status_code == 404

    @pytest.mark.parametrize("action", ACTIONS)
    def test_unauthenticated_gets_401(self, instance, action):
        assert control(APIClient(), instance, action).status_code == 401

    @pytest.mark.parametrize("action", ACTIONS)
    def test_owner_without_manage_gets_403(self, api_client, instance, action):
        assert control(api_client, instance, action).status_code == 403
        assert status_of(instance) == Status.RUNNING

    def test_owner_with_manage_on_the_data_set_can_control(self, instance, user, data_set):
        assign_role(user, data_set, make_role("owner-role", MANAGE))
        client = client_for(user)

        assert control(client, instance, "pause").status_code == 200
        assert control(client, instance, "resume").status_code == 200
        assert control(client, instance, "terminate").status_code == 200

    def test_manage_on_another_data_set_does_not_apply_to_an_owner(self, instance, user):
        assign_role(user, baker.make(DataSet), make_role("elsewhere-role", MANAGE))

        assert control(client_for(user), instance, "pause").status_code == 403

    def test_manage_without_owning_the_instance_gets_403_when_it_is_visible(self, instance, member_with):
        assert control(member_with(MANAGE, VIEW_ALL), instance, "pause").status_code == 403

    def test_manage_without_owning_the_instance_gets_404_when_it_is_not_visible(self, instance, member_with):
        assert control(member_with(MANAGE), instance, "pause").status_code == 404

    def test_removed_owner_with_manage_no_longer_controls_it(self, instance, user):
        grant(user, MANAGE)
        instance.owners.filter(user=user).delete()

        assert control(client_for(user), instance, "pause").status_code == 404

    def test_view_all_holder_cannot_control(self, instance, member_with):
        assert control(member_with(VIEW_ALL), instance, "pause").status_code == 403
        assert status_of(instance) == Status.RUNNING

    def test_manage_all_holder_on_the_data_set_can_control(self, instance, member_with):
        manager = member_with(VIEW_ALL, MANAGE_ALL)
        assert control(manager, instance, "pause").status_code == 200
        assert control(manager, instance, "resume").status_code == 200
        assert control(manager, instance, "terminate").status_code == 200

    def test_global_manage_all_holder_can_control(self, instance):
        manager = client_for(grant(baker.make(User), VIEW_ALL, MANAGE_ALL))
        assert control(manager, instance, "pause").status_code == 200

    def test_manage_all_on_another_data_set_does_not_apply(self, instance):
        member = baker.make(User)
        assign_role(member, baker.make(DataSet), make_role("elsewhere", VIEW_ALL, MANAGE_ALL))
        assert control(client_for(member), instance, "pause").status_code == 404

    def test_manage_all_holder_does_not_control_an_instance_of_another_data_set(
        self, agent, member_with, fake_definition_registered
    ):
        foreign_agent = baker.make(type(agent), dataset=baker.make(DataSet), agent_type=agent.agent_type, config={})
        foreign = AlwaysOnAgentService().start_instance(foreign_agent, baker.make(User), "fake-always-on")
        assert control(member_with(VIEW_ALL, MANAGE_ALL), foreign, "pause").status_code == 404


@pytest.mark.django_db
class TestPausedBy:
    @pytest.fixture
    def manager(self, data_set):
        member = baker.make(User)
        assign_role(member, data_set, make_role("manager", VIEW_ALL, MANAGE_ALL))
        return member

    @pytest.fixture(autouse=True)
    def owner_holds_manage(self, user):
        grant(user, MANAGE)

    def test_pausing_records_who_paused(self, api_client, instance, user):
        control(api_client, instance, "pause")
        instance.refresh_from_db()
        assert instance.paused_by == user

    def test_resuming_clears_it(self, api_client, instance):
        control(api_client, instance, "pause")
        control(api_client, instance, "resume")
        instance.refresh_from_db()
        assert instance.paused_by is None

    def test_an_owner_resumes_what_a_manager_of_every_instance_paused(self, api_client, instance, manager):
        assert control(client_for(manager), instance, "pause").status_code == 200

        assert control(api_client, instance, "resume").status_code == 200
        assert status_of(instance) == Status.RUNNING

    def test_a_manager_of_every_instance_resumes_what_an_owner_paused(self, api_client, instance, manager):
        control(api_client, instance, "pause")

        assert control(client_for(manager), instance, "resume").status_code == 200
