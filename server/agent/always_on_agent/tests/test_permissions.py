import pytest
from model_bakery import baker

from account.authorization import PERMISSIONS
from account.models import User
from account.tests.helpers import assign_role, client_for, grant, make_role
from agent.always_on_agent.services import AlwaysOnAgentService
from agent.always_on_agent.tests.fake_agent import FakeAlwaysOnAgentDefinition
from agent.models import AlwaysOnAgentEvent
from catalog.models import DataSet

CREATE = PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.CREATE
VIEW_ALL = PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.VIEW_ALL
PUSH_EVENTS = PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.PUSH_EVENTS
KEY = FakeAlwaysOnAgentDefinition.ALWAYS_ON_AGENT_KEY


@pytest.fixture
def other_instance(agent, fake_definition_registered):
    return AlwaysOnAgentService().start_instance(agent, baker.make(User), KEY)


def data_set_member(data_set, *codenames: str):
    member = baker.make(User)
    assign_role(member, data_set, make_role("member-role", *codenames))
    return member


def instance_urls(agent, instance):
    return [
        f"/api/always-on-agent-instances/?agent_id={agent.pk}",
        f"/api/always-on-agent-instances/{instance.pk}/",
        f"/api/always-on-agent-instances/{instance.pk}/events/",
        f"/api/always-on-agent-instances/{instance.pk}/events/{baker.make(AlwaysOnAgentEvent, instance=instance).pk}/",
    ]


@pytest.mark.django_db
@pytest.mark.usefixtures("fake_definition_registered")
class TestCreate:
    @pytest.fixture
    def endpoints(self, agent):
        return [
            ("get", f"/api/agents/{agent.pk}/always-on-agent-definitions/", None),
            ("post", f"/api/agents/{agent.pk}/always-on-agent-instances/", {"always_on_agent_key": KEY}),
        ]

    def test_global_holder_is_allowed(self, endpoints):
        holder = grant(baker.make(User), CREATE)
        for method, url, body in endpoints:
            assert getattr(client_for(holder), method)(url, body, format="json").status_code in (200, 201)

    def test_holder_on_the_data_set_is_allowed(self, endpoints, data_set):
        member = data_set_member(data_set, CREATE)
        for method, url, body in endpoints:
            assert getattr(client_for(member), method)(url, body, format="json").status_code in (200, 201)

    def test_member_without_create_gets_403(self, endpoints, data_set):
        member = data_set_member(data_set)
        for method, url, body in endpoints:
            assert getattr(client_for(member), method)(url, body, format="json").status_code == 403

    def test_non_member_gets_404(self, endpoints):
        for method, url, body in endpoints:
            assert getattr(client_for(baker.make(User)), method)(url, body, format="json").status_code == 404

    def test_create_on_another_data_set_does_not_apply(self, endpoints):
        member = data_set_member(baker.make(DataSet), CREATE)
        for method, url, body in endpoints:
            assert getattr(client_for(member), method)(url, body, format="json").status_code == 404

    def test_view_all_does_not_allow_creating(self, endpoints, data_set):
        watcher = data_set_member(data_set, VIEW_ALL)
        for method, url, body in endpoints:
            assert getattr(client_for(watcher), method)(url, body, format="json").status_code == 403


@pytest.mark.django_db
class TestVisibility:
    def test_owner_sees_the_instance_without_any_permission(self, agent, instance, user):
        for url in instance_urls(agent, instance):
            assert client_for(user).get(url).status_code == 200

    def test_stranger_sees_nothing(self, agent, instance):
        stranger = client_for(baker.make(User))
        assert stranger.get(instance_urls(agent, instance)[0]).data["results"] == []
        assert stranger.get(instance_urls(agent, instance)[1]).status_code == 404
        assert stranger.get(instance_urls(agent, instance)[2]).status_code == 404
        assert stranger.get(instance_urls(agent, instance)[3]).status_code == 404

    def test_create_holder_does_not_see_other_peoples_instances(self, agent, instance, data_set):
        creator = data_set_member(data_set, CREATE)
        assert client_for(creator).get(instance_urls(agent, instance)[0]).data["results"] == []
        assert client_for(creator).get(instance_urls(agent, instance)[1]).status_code == 404

    def test_global_view_all_sees_every_instance(self, agent, instance, other_instance):
        watcher = client_for(grant(baker.make(User), VIEW_ALL))
        urls = instance_urls(agent, other_instance)
        assert {row["id"] for row in watcher.get(urls[0]).data["results"]} == {instance.pk, other_instance.pk}
        assert watcher.get(urls[1]).status_code == 200
        assert watcher.get(urls[2]).status_code == 200
        assert watcher.get(urls[3]).status_code == 200

    def test_view_all_on_the_data_set_sees_its_instances(self, agent, instance, other_instance, data_set):
        watcher = client_for(data_set_member(data_set, VIEW_ALL))
        urls = instance_urls(agent, other_instance)
        assert {row["id"] for row in watcher.get(urls[0]).data["results"]} == {instance.pk, other_instance.pk}
        assert watcher.get(urls[1]).status_code == 200
        assert watcher.get(urls[2]).status_code == 200
        assert watcher.get(urls[3]).status_code == 200

    def test_view_all_on_another_data_set_does_not_apply(self, agent, other_instance):
        watcher = client_for(data_set_member(baker.make(DataSet), VIEW_ALL))
        urls = instance_urls(agent, other_instance)
        assert watcher.get(urls[0]).data["results"] == []
        assert watcher.get(urls[1]).status_code == 404
        assert watcher.get(urls[2]).status_code == 404
        assert watcher.get(urls[3]).status_code == 404


@pytest.mark.django_db
class TestPostEvent:
    def push(self, client, instance):
        body = {"type": "order.created", "input": {"order_id": 1}}
        return client.post(f"/api/always-on-agent-instances/{instance.pk}/events/", body, format="json")

    def test_view_all_holder_gets_403_pushing_to_someone_elses_instance(self, other_instance):
        watcher = client_for(grant(baker.make(User), VIEW_ALL))
        response = self.push(watcher, other_instance)
        assert (response.status_code, response.data["detail"]) == (
            403,
            "Only the owner of an instance can push events to it.",
        )
        assert not AlwaysOnAgentEvent.objects.exists()

    def test_owner_without_push_events_gets_403(self, instance, user):
        assert self.push(client_for(user), instance).status_code == 403
        assert not AlwaysOnAgentEvent.objects.exists()

    def test_owner_with_global_push_events_pushes(self, instance, user):
        assert self.push(client_for(grant(user, PUSH_EVENTS)), instance).status_code == 202

    def test_owner_with_push_events_on_the_data_set_pushes(self, agent, fake_definition_registered, data_set):
        owner = data_set_member(data_set, PUSH_EVENTS)
        owned = AlwaysOnAgentService().start_instance(agent, owner, KEY)
        assert self.push(client_for(owner), owned).status_code == 202

    def test_push_events_on_another_data_set_does_not_apply(self, instance, user):
        assign_role(user, baker.make(DataSet), make_role("elsewhere", PUSH_EVENTS))
        assert self.push(client_for(user), instance).status_code == 403

    def test_view_all_and_manage_all_do_not_allow_pushing(self, instance, user, data_set):
        assign_role(user, data_set, make_role("watcher", VIEW_ALL, PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.MANAGE_ALL))
        assert self.push(client_for(user), instance).status_code == 403
