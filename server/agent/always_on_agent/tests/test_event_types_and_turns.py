import pytest
from django.test import override_settings
from langchain_core.messages import AIMessage, HumanMessage
from model_bakery import baker

from agent.always_on_agent.services import (
    AlwaysOnAgentMismatchError,
    AlwaysOnAgentService,
    UnknownAlwaysOnAgentError,
)
from agent.always_on_agent.tasks import process_inbox_queue_task
from agent.always_on_agent.tests.fake_agent import FakeAlwaysOnAgentDefinition
from agent.conversation.manager import ConversationManager
from agent.core.agents.default_config import get_default_config
from agent.models import Agent, AlwaysOnAgentEvent, AlwaysOnAgentInstance, Conversation, Message

DEFINITION_PATH = "agent.always_on_agent.tests.fake_agent.FakeAlwaysOnAgentDefinition"


class FakeModel:
    def __init__(self):
        self.calls = []
        self.replies = []
        self.handle_on_call = None

    def get_answer(
        self, conversation, question_message, streaming, tool_scratchpad=None, config_resolver=None, overrides=None
    ):
        self.calls.append({"message": question_message, "streaming": streaming, "config_resolver": config_resolver})
        reply = self.replies.pop(0) if self.replies else "ok"
        history = config_resolver.defaults().memory.chat_history_class(
            get_default_config().repositories.conversation(Conversation), conversation.pk
        )
        history.add_messages([HumanMessage(content=question_message), AIMessage(content=reply)])
        if self.handle_on_call is not None and len(self.calls) >= self.handle_on_call:
            tool_scratchpad.record("order_handled", True)
        return reply


@pytest.fixture
def model(monkeypatch):
    fake = FakeModel()
    monkeypatch.setattr(ConversationManager, "get_answer", fake.get_answer)
    monkeypatch.setattr(process_inbox_queue_task, "delay", lambda instance_id: process_inbox_queue_task(instance_id))
    return fake


@pytest.fixture(autouse=True)
def settings_override():
    with override_settings(AVAILABLE_ALWAYS_ON_AGENT_DEFINITIONS=[DEFINITION_PATH]):
        yield


@pytest.fixture
def instance(data_set, user):
    agent = baker.make(Agent, dataset=data_set, agent_type=FakeAlwaysOnAgentDefinition.AGENT_KEY, config={})
    return AlwaysOnAgentService().start_instance(agent, user, FakeAlwaysOnAgentDefinition.ALWAYS_ON_AGENT_KEY)


def post(instance, event_type, input, django_capture_on_commit_callbacks, priority=None):
    with django_capture_on_commit_callbacks(execute=True):
        return AlwaysOnAgentService().post_event(instance, event_type, input, priority)


@pytest.mark.django_db
class TestStartInstance:
    def test_unknown_key_is_rejected(self, data_set, user):
        agent = baker.make(Agent, dataset=data_set, agent_type=FakeAlwaysOnAgentDefinition.AGENT_KEY, config={})
        with pytest.raises(UnknownAlwaysOnAgentError):
            AlwaysOnAgentService().start_instance(agent, user, "nope")
        assert not AlwaysOnAgentInstance.objects.exists()

    def test_definition_of_another_agent_is_rejected(self, data_set, user):
        agent = baker.make(Agent, dataset=data_set, agent_type="other-agent", config={})
        with pytest.raises(AlwaysOnAgentMismatchError):
            AlwaysOnAgentService().start_instance(agent, user, FakeAlwaysOnAgentDefinition.ALWAYS_ON_AGENT_KEY)
        assert not AlwaysOnAgentInstance.objects.exists()


@pytest.mark.django_db
class TestIngest:
    def test_priority_defaults_per_event_type(self, instance, model, django_capture_on_commit_callbacks):
        order = post(instance, "order.created", {"order_id": 1}, django_capture_on_commit_callbacks)
        message = post(instance, "user.message", {"text": "hi"}, django_capture_on_commit_callbacks)
        assert order.priority == AlwaysOnAgentEvent.Priority.NORMAL
        assert message.priority == AlwaysOnAgentEvent.Priority.HIGH

    def test_explicit_priority_wins(self, instance, model, django_capture_on_commit_callbacks):
        event = post(instance, "user.message", {"text": "hi"}, django_capture_on_commit_callbacks, priority=0)
        assert event.priority == AlwaysOnAgentEvent.Priority.LOW


@pytest.mark.django_db
class TestEventFinishedAt:
    def test_is_set_when_the_event_finishes(self, instance, model, django_capture_on_commit_callbacks):
        model.handle_on_call = 1
        event = post(instance, "order.created", {"order_id": 7}, django_capture_on_commit_callbacks)
        event.refresh_from_db()
        assert (event.status, event.finished_at is not None) == ("finished", True)

    def test_is_set_when_the_event_fails(self, instance, model, django_capture_on_commit_callbacks):
        event = post(instance, "order.created", {"order_id": 7}, django_capture_on_commit_callbacks)
        event.refresh_from_db()
        assert (event.status, event.finished_at is not None) == ("failed", True)

    def test_is_empty_while_the_event_waits(self, instance):
        event = baker.make(AlwaysOnAgentEvent, instance=instance)
        assert event.finished_at is None


@pytest.mark.django_db
class TestSilentTurn:
    def test_runs_without_streaming_and_prompts_event(self, instance, model, django_capture_on_commit_callbacks):
        model.handle_on_call = 1
        post(instance, "order.created", {"order_id": 7}, django_capture_on_commit_callbacks)
        call = model.calls[0]
        assert call["streaming"] is False
        assert call["message"] == "A new order arrived: 7"

    def test_failed_validator_feeds_back_and_retries_in_the_same_turn(
        self, instance, model, django_capture_on_commit_callbacks
    ):
        model.handle_on_call = 2
        event = post(instance, "order.created", {"order_id": 7}, django_capture_on_commit_callbacks)
        event.refresh_from_db()
        assert len(model.calls) == 2
        assert "order_handled" in model.calls[1]["message"]
        assert (event.status, event.turns.count()) == ("finished", 1)

    def test_turn_fails_when_validation_never_passes(self, instance, model, django_capture_on_commit_callbacks):
        event = post(instance, "order.created", {"order_id": 7}, django_capture_on_commit_callbacks)
        event.refresh_from_db()
        turn = event.turns.get()
        assert (event.status, turn.status) == ("failed", "failed")
        assert "TurnValidationError" in turn.error
        assert len(model.calls) == 3


@pytest.mark.django_db
class TestUserMessageTurn:
    def test_asks_the_text_without_streaming(self, instance, model, django_capture_on_commit_callbacks):
        model.replies = ["hello there"]
        event = post(instance, "user.message", {"text": "hi"}, django_capture_on_commit_callbacks)
        call = model.calls[0]
        assert call["message"] == "hi"
        assert call["streaming"] is False
        turn = event.turns.get()
        assert turn.messages.filter(type=Message.MessageType.EVENT).count() == 1

    def test_empty_reply_is_retried(self, instance, model, django_capture_on_commit_callbacks):
        model.replies = ["  ", "now an answer"]
        event = post(instance, "user.message", {"text": "hi"}, django_capture_on_commit_callbacks)
        assert len(model.calls) == 2
        assert event.turns.get().messages.filter(type=Message.MessageType.EVENT).count() == 2
