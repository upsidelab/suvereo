import pytest
from langchain_core.messages import AIMessage, HumanMessage
from model_bakery import baker

from account.authorization import PERMISSIONS
from account.tests.helpers import grant
from agent.always_on_agent.tasks import process_inbox_queue_task
from agent.always_on_agent.tests.fake_agent import FakeAlwaysOnAgentDefinition
from agent.conversation.manager import ConversationManager
from agent.core.agents.default_config import get_default_config
from agent.models import (
    Agent,
    AlwaysOnAgentEvent,
    AlwaysOnAgentInstance,
    AlwaysOnAgentInstanceOwner,
    Conversation,
    Message,
)

OTHER_DEFINITION_PATH = "agent.always_on_agent.tests.fake_agent.OtherFakeAlwaysOnAgentDefinition"
handled: list[str] = []


def fake_get_answer(
    self, conversation, question_message, streaming, tool_scratchpad=None, config_resolver=None, overrides=None
):
    if "fail" in question_message:
        raise RuntimeError("boom")
    if tool_scratchpad is not None and "A new order" in question_message:
        tool_scratchpad.record("order_handled", True)
    handled.append(question_message)
    history = config_resolver.defaults().memory.chat_history_class(
        get_default_config().repositories.conversation(Conversation), conversation.pk
    )
    history.add_messages([HumanMessage(content=question_message), AIMessage(content="noted")])
    return "noted"


@pytest.fixture(autouse=True)
def fake_agent(monkeypatch, fake_definition_registered):
    handled.clear()
    monkeypatch.setattr(ConversationManager, "get_answer", fake_get_answer)


@pytest.fixture
def push_events_permission(user):
    grant(user, PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.PUSH_EVENTS)


@pytest.fixture
def create_permission(user):
    grant(
        user,
        PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.CREATE,
        PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.PUSH_EVENTS,
        PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.MANAGE,
    )


START_BODY = {"always_on_agent_key": FakeAlwaysOnAgentDefinition.ALWAYS_ON_AGENT_KEY}


def post_event(client, instance, **overrides):
    body = {"type": "order.created", "input": {"order_id": 1}} | overrides
    return client.post(f"/api/always-on-agent-instances/{instance.pk}/events/", body, format="json")


@pytest.mark.django_db
@pytest.mark.usefixtures("create_permission")
class TestStartInstance:
    def test_creator_starts_running_instance_with_own_conversation(self, api_client, agent, user):
        response = api_client.post(f"/api/agents/{agent.pk}/always-on-agent-instances/", START_BODY, format="json")
        assert response.status_code == 201
        instance = AlwaysOnAgentInstance.objects.get(pk=response.data["id"])
        assert (instance.created_by_user, instance.status) == (user, AlwaysOnAgentInstance.Status.RUNNING)
        assert [owner.user for owner in instance.owners.all()] == [user]
        assert instance.conversation.agent == agent
        assert instance.always_on_agent_key == FakeAlwaysOnAgentDefinition.ALWAYS_ON_AGENT_KEY

    def test_the_key_is_required(self, api_client, agent):
        assert api_client.post(f"/api/agents/{agent.pk}/always-on-agent-instances/").status_code == 400

    def test_unknown_key_is_rejected(self, api_client, agent):
        url = f"/api/agents/{agent.pk}/always-on-agent-instances/"
        assert api_client.post(url, {"always_on_agent_key": "nope"}, format="json").status_code == 400

    def test_key_of_another_agents_definition_is_rejected(self, api_client, data_set):
        other = baker.make(Agent, dataset=data_set, agent_type="unknown", config={})
        url = f"/api/agents/{other.pk}/always-on-agent-instances/"
        assert api_client.post(url, START_BODY, format="json").status_code == 400

    def test_unauthenticated(self, agent):
        from rest_framework.test import APIClient

        assert APIClient().post(f"/api/agents/{agent.pk}/always-on-agent-instances/").status_code == 401


@pytest.mark.django_db
@pytest.mark.usefixtures("push_events_permission")
class TestPostEvent:
    def test_owner_posts_event_and_it_is_processed(
        self, api_client, instance, django_capture_on_commit_callbacks, monkeypatch
    ):
        monkeypatch.setattr(
            process_inbox_queue_task, "delay", lambda instance_id: process_inbox_queue_task(instance_id)
        )
        with django_capture_on_commit_callbacks(execute=True):
            response = post_event(api_client, instance, priority="high")
        assert response.status_code == 202
        event = AlwaysOnAgentEvent.objects.get()
        assert (event.status, event.priority, event.attempts) == ("finished", AlwaysOnAgentEvent.Priority.HIGH, 1)
        assert len(handled) == 1
        turn = event.turns.get()
        assert turn.status == "finished"
        assert turn.messages.filter(type=Message.MessageType.EVENT).count() == 1
        assert turn.messages.filter(type=Message.MessageType.HUMAN).count() == 0
        assert turn.messages.filter(type=Message.MessageType.AI).count() == 1

    def test_event_type_not_accepted(self, api_client, instance):
        assert post_event(api_client, instance, type="other").status_code == 400
        assert not AlwaysOnAgentEvent.objects.exists()

    def test_input_is_validated_against_the_schema(self, api_client, instance):
        response = post_event(api_client, instance, input={"order_id": "abc"})
        assert response.status_code == 400
        assert response.data["input"][0]["loc"] == ("order_id",)
        assert not AlwaysOnAgentEvent.objects.exists()

    def test_invalid_priority(self, api_client, instance):
        assert post_event(api_client, instance, priority="urgent").status_code == 400

    def test_non_owner_gets_404(self, instance):
        from rest_framework.test import APIClient

        client = APIClient()
        client.force_authenticate(user=baker.make("account.User"))
        assert post_event(client, instance).status_code == 404

    def test_instance_with_unregistered_definition_gets_409(self, api_client, instance, settings):
        settings.AVAILABLE_ALWAYS_ON_AGENT_DEFINITIONS = []
        assert post_event(api_client, instance).status_code == 409
        assert not AlwaysOnAgentEvent.objects.exists()

    def test_terminated_instance_rejects_events(self, api_client, instance):
        instance.status = AlwaysOnAgentInstance.Status.TERMINATED
        instance.save()
        assert post_event(api_client, instance).status_code == 409

    def test_unauthenticated(self, instance):
        from rest_framework.test import APIClient

        assert post_event(APIClient(), instance).status_code == 401


@pytest.mark.django_db
@pytest.mark.usefixtures("create_permission")
class TestDefinitions:
    def test_lists_definitions_with_event_types_and_input_schemas(self, api_client, agent):
        response = api_client.get(f"/api/agents/{agent.pk}/always-on-agent-definitions/")
        assert response.status_code == 200
        assert [definition["key"] for definition in response.data] == ["fake-always-on"]
        event_types = {event_type["type"]: event_type for event_type in response.data[0]["event_types"]}
        assert set(event_types) == {"order.created", "user.message"}
        order = event_types["order.created"]
        assert order["input_schema"]["properties"]["order_id"]["type"] == "integer"
        assert order["default_priority"] == "normal"

    def test_agent_without_definitions_gets_empty_list(self, api_client, data_set):
        other = baker.make(Agent, dataset=data_set, agent_type="unknown", config={})
        assert api_client.get(f"/api/agents/{other.pk}/always-on-agent-definitions/").data == []

    def test_unknown_agent(self, api_client):
        assert api_client.get("/api/agents/0/always-on-agent-definitions/").status_code == 404

    def test_unauthenticated(self, agent):
        from rest_framework.test import APIClient

        assert APIClient().get(f"/api/agents/{agent.pk}/always-on-agent-definitions/").status_code == 401


@pytest.mark.django_db
class TestInstances:
    def test_lists_only_own_instances_of_the_agent(self, api_client, agent, instance, data_set):
        from agent.always_on_agent.services import AlwaysOnAgentService

        AlwaysOnAgentService().start_instance(agent, baker.make("account.User"), "fake-always-on")
        response = api_client.get(f"/api/always-on-agent-instances/?agent_id={agent.pk}")
        assert [row["id"] for row in response.data["results"]] == [instance.pk]

    def test_retrieve_own_instance(self, api_client, instance):
        assert api_client.get(f"/api/always-on-agent-instances/{instance.pk}/").data["id"] == instance.pk

    def test_detail_includes_accepted_event_types_with_schemas(self, api_client, instance):
        event_types = api_client.get(f"/api/always-on-agent-instances/{instance.pk}/").data["event_types"]
        assert {event_type["type"] for event_type in event_types} == {"order.created", "user.message"}
        order = next(event_type for event_type in event_types if event_type["type"] == "order.created")
        assert order["input_schema"]["properties"]["order_id"]["type"] == "integer"

    def test_detail_of_instance_with_unregistered_definition_has_no_event_types(self, api_client, instance, settings):
        settings.AVAILABLE_ALWAYS_ON_AGENT_DEFINITIONS = []
        assert api_client.get(f"/api/always-on-agent-instances/{instance.pk}/").data["event_types"] == []

    def test_detail_counts_events_by_status(self, api_client, instance):
        baker.make(AlwaysOnAgentEvent, instance=instance, _quantity=2)
        baker.make(AlwaysOnAgentEvent, instance=instance, status=AlwaysOnAgentEvent.Status.FAILED)
        baker.make(AlwaysOnAgentEvent, status=AlwaysOnAgentEvent.Status.FINISHED)
        counts = api_client.get(f"/api/always-on-agent-instances/{instance.pk}/").data["event_counts"]
        assert counts == {"pending": 2, "in_progress": 0, "finished": 0, "failed": 1}

    def test_list_does_not_include_event_types(self, api_client, agent, instance):
        rows = api_client.get(f"/api/always-on-agent-instances/?agent_id={agent.pk}").data["results"]
        assert "event_types" not in rows[0]

    def test_retrieve_foreign_instance_gets_404(self, instance):
        from rest_framework.test import APIClient

        client = APIClient()
        client.force_authenticate(user=baker.make("account.User"))
        assert client.get(f"/api/always-on-agent-instances/{instance.pk}/").status_code == 404

    def test_unauthenticated(self, agent):
        from rest_framework.test import APIClient

        assert APIClient().get("/api/always-on-agent-instances/").status_code == 401


@pytest.mark.django_db
class TestListEvents:
    def test_defaults_to_all_events_newest_first(self, api_client, instance):
        events = [
            baker.make(AlwaysOnAgentEvent, instance=instance, status=status) for status in AlwaysOnAgentEvent.Status
        ]
        response = api_client.get(f"/api/always-on-agent-instances/{instance.pk}/events/")
        assert [row["id"] for row in response.data["results"]] == [event.pk for event in reversed(events)]

    def test_is_paginated(self, api_client, instance):
        baker.make(AlwaysOnAgentEvent, instance=instance, _quantity=30)
        response = api_client.get(f"/api/always-on-agent-instances/{instance.pk}/events/")
        assert (response.data["count"], len(response.data["results"])) == (30, 25)
        assert len(api_client.get(response.data["next"]).data["results"]) == 5

    def test_pending_events_come_in_processing_order(self, api_client, instance):
        low = baker.make(AlwaysOnAgentEvent, instance=instance, priority=AlwaysOnAgentEvent.Priority.LOW)
        first_normal = baker.make(AlwaysOnAgentEvent, instance=instance, priority=AlwaysOnAgentEvent.Priority.NORMAL)
        high = baker.make(AlwaysOnAgentEvent, instance=instance, priority=AlwaysOnAgentEvent.Priority.HIGH)
        second_normal = baker.make(AlwaysOnAgentEvent, instance=instance, priority=AlwaysOnAgentEvent.Priority.NORMAL)
        baker.make(AlwaysOnAgentEvent, instance=instance, status=AlwaysOnAgentEvent.Status.FINISHED)
        response = api_client.get(f"/api/always-on-agent-instances/{instance.pk}/events/?status=pending")
        assert [row["id"] for row in response.data["results"]] == [high.pk, first_normal.pk, second_normal.pk, low.pk]
        assert response.data["results"][0]["priority"] == "high"

    def test_filters_by_status(self, api_client, instance):
        finished = baker.make(AlwaysOnAgentEvent, instance=instance, status=AlwaysOnAgentEvent.Status.FINISHED)
        baker.make(AlwaysOnAgentEvent, instance=instance)
        response = api_client.get(f"/api/always-on-agent-instances/{instance.pk}/events/?status=finished")
        assert [row["id"] for row in response.data["results"]] == [finished.pk]

    def test_filters_by_priority(self, api_client, instance):
        high = baker.make(AlwaysOnAgentEvent, instance=instance, priority=AlwaysOnAgentEvent.Priority.HIGH)
        baker.make(AlwaysOnAgentEvent, instance=instance, priority=AlwaysOnAgentEvent.Priority.LOW)
        response = api_client.get(f"/api/always-on-agent-instances/{instance.pk}/events/?priority=high")
        assert [row["id"] for row in response.data["results"]] == [high.pk]

    def test_filters_by_type(self, api_client, instance):
        message = baker.make(AlwaysOnAgentEvent, instance=instance, type="user.message")
        baker.make(AlwaysOnAgentEvent, instance=instance, type="order.created")
        response = api_client.get(f"/api/always-on-agent-instances/{instance.pk}/events/?type=user.message")
        assert [row["id"] for row in response.data["results"]] == [message.pk]

    def test_page_size_is_configurable_up_to_a_limit(self, api_client, instance):
        baker.make(AlwaysOnAgentEvent, instance=instance, _quantity=30)
        url = f"/api/always-on-agent-instances/{instance.pk}/events/"
        assert len(api_client.get(f"{url}?page_size=30").data["results"]) == 30
        assert len(api_client.get(f"{url}?page_size=1000").data["results"]) == 30

    def test_unknown_priority_is_rejected(self, api_client, instance):
        response = api_client.get(f"/api/always-on-agent-instances/{instance.pk}/events/?priority=urgent")
        assert response.status_code == 400

    def test_foreign_instance_gets_404(self, instance):
        from rest_framework.test import APIClient

        client = APIClient()
        client.force_authenticate(user=baker.make("account.User"))
        assert client.get(f"/api/always-on-agent-instances/{instance.pk}/events/").status_code == 404

    def test_unauthenticated(self, instance):
        from rest_framework.test import APIClient

        assert APIClient().get(f"/api/always-on-agent-instances/{instance.pk}/events/").status_code == 401


@pytest.mark.django_db
class TestEventDetail:
    def test_returns_the_same_fields_as_the_list(self, api_client, instance):
        event = baker.make(
            AlwaysOnAgentEvent, instance=instance, status=AlwaysOnAgentEvent.Status.FAILED, input={"a": 1}
        )
        base = f"/api/always-on-agent-instances/{instance.pk}/events/"
        assert api_client.get(f"{base}{event.pk}/").data == api_client.get(base).data["results"][0]

    def test_event_of_another_instance_gets_404(self, api_client, instance, agent, user):
        from agent.always_on_agent.services import AlwaysOnAgentService

        other = AlwaysOnAgentService().start_instance(agent, user, "fake-always-on")
        event = baker.make(AlwaysOnAgentEvent, instance=other)
        assert api_client.get(f"/api/always-on-agent-instances/{instance.pk}/events/{event.pk}/").status_code == 404

    def test_unauthenticated(self, instance):
        from rest_framework.test import APIClient

        event = baker.make(AlwaysOnAgentEvent, instance=instance)
        assert APIClient().get(f"/api/always-on-agent-instances/{instance.pk}/events/{event.pk}/").status_code == 401


@pytest.mark.django_db
class TestListInstancesAcrossAgents:
    def test_lists_own_instances_filtered_by_dataset(self, api_client, agent, user, data_set):
        grant(user, PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.CREATE)
        api_client.post(f"/api/agents/{agent.pk}/always-on-agent-instances/", START_BODY, format="json")
        response = api_client.get(f"/api/always-on-agent-instances/?data_set_id={data_set.pk}")
        assert [row["created_by_user_email"] for row in response.data["results"]] == [user.email]
        assert api_client.get("/api/always-on-agent-instances/?data_set_id=0").data["results"] == []
        assert api_client.get("/api/always-on-agent-instances/?status=terminated").data["results"] == []

    def test_lists_the_event_types_the_definition_accepts(self, api_client, agent, user, data_set):
        grant(user, PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.CREATE)
        api_client.post(f"/api/agents/{agent.pk}/always-on-agent-instances/", START_BODY, format="json")
        results = api_client.get(f"/api/always-on-agent-instances/?data_set_id={data_set.pk}").data["results"]
        assert results[0]["accepted_event_types"] == ["order.created", "user.message"]
        AlwaysOnAgentInstance.objects.update(always_on_agent_key="removed-definition")
        results = api_client.get(f"/api/always-on-agent-instances/?data_set_id={data_set.pk}").data["results"]
        assert results[0]["accepted_event_types"] == []

    @pytest.fixture
    def one_per_status(self, agent, user):
        instances = {
            status: baker.make(
                AlwaysOnAgentInstance,
                agent=agent,
                conversation=baker.make(Conversation, user=user, data_set=agent.dataset, agent=agent),
                created_by_user=user,
                status=status,
            )
            for status in AlwaysOnAgentInstance.Status.values
        }
        for instance in instances.values():
            baker.make(AlwaysOnAgentInstanceOwner, instance=instance, user=user)
        return instances

    def listed(self, api_client, query=""):
        response = api_client.get(f"/api/always-on-agent-instances/{query}")
        return {row["status"] for row in response.data["results"]}

    def test_lists_running_and_paused_by_default(self, api_client, one_per_status):
        assert self.listed(api_client) == {"running", "paused"}
        assert self.listed(api_client, "?status=active") == {"running", "paused"}

    def test_all_includes_terminated(self, api_client, one_per_status):
        assert self.listed(api_client, "?status=all") == {"running", "paused", "terminated"}

    @pytest.mark.parametrize("status", AlwaysOnAgentInstance.Status.values)
    def test_a_single_status_lists_only_it(self, api_client, one_per_status, status):
        assert self.listed(api_client, f"?status={status}") == {status}

    def test_unknown_status_gets_400(self, api_client, one_per_status):
        assert api_client.get("/api/always-on-agent-instances/?status=stopped").status_code == 400

    def test_unauthenticated(self):
        from rest_framework.test import APIClient

        assert APIClient().get("/api/always-on-agent-instances/").status_code == 401
