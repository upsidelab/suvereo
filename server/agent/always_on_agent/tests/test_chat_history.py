import pytest
from langchain_core.messages import AIMessage, HumanMessage, ToolMessage
from model_bakery import baker

from agent.always_on_agent.chat_history import AlwaysOnChatHistory
from agent.core.agents.default_config import get_default_config
from agent.core.memory import PersistentChatHistory
from agent.models import AlwaysOnAgentEvent, AlwaysOnAgentInstance, AlwaysOnAgentTurn, Conversation, Message


@pytest.fixture
def instance(conversation):
    return baker.make(AlwaysOnAgentInstance, conversation=conversation)


@pytest.fixture
def turn(instance):
    event = baker.make(AlwaysOnAgentEvent, instance=instance)
    return AlwaysOnAgentTurn.objects.create(event=event)


def history(conversation, history_class):
    return history_class(get_default_config().repositories.conversation(Conversation), conversation.pk)


TURN_MESSAGES = [
    HumanMessage(content="event"),
    AIMessage(content="", tool_calls=[{"id": "call-1", "name": "tool", "args": {}}]),
    ToolMessage(content="done", tool_call_id="call-1", name="tool"),
    AIMessage(content="reply"),
]


@pytest.mark.django_db
class TestAlwaysOnChatHistory:
    def test_event_message_is_stored_as_event(self, conversation, turn):
        history(conversation, AlwaysOnChatHistory.for_turn(turn)).add_messages(TURN_MESSAGES)
        assert conversation.messages.filter(type=Message.MessageType.EVENT).count() == 1
        assert conversation.messages.filter(type=Message.MessageType.HUMAN).count() == 0

    def test_every_message_of_the_turn_links_to_it(self, conversation, turn):
        history(conversation, AlwaysOnChatHistory.for_turn(turn)).add_messages(TURN_MESSAGES)
        assert conversation.messages.count() == 4
        assert turn.messages.count() == 4

    def test_event_messages_are_read_back_as_human_messages(self, conversation, turn):
        history(conversation, AlwaysOnChatHistory.for_turn(turn)).add_messages(TURN_MESSAGES)
        assert isinstance(history(conversation, AlwaysOnChatHistory.for_turn(turn)).messages[0], HumanMessage)

    def test_each_bound_history_links_to_its_own_turn(self, conversation, turn):
        other = AlwaysOnAgentTurn.objects.create(event=turn.event)
        history(conversation, AlwaysOnChatHistory.for_turn(other)).add_messages([AIMessage(content="reply")])
        assert other.messages.count() == 1
        assert turn.messages.count() == 0

    def test_unbound_history_cannot_write(self, conversation):
        with pytest.raises(AttributeError):
            history(conversation, AlwaysOnChatHistory).add_messages(TURN_MESSAGES)
        assert conversation.messages.count() == 0

    def test_plain_history_is_unchanged(self, conversation, turn):
        history(conversation, PersistentChatHistory).add_messages(TURN_MESSAGES)
        assert conversation.messages.filter(type=Message.MessageType.HUMAN).count() == 1
        assert conversation.messages.filter(turn__isnull=False).count() == 0
