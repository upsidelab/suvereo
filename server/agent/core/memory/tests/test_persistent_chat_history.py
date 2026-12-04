import pytest
from django.contrib.auth import get_user_model
from langchain_core.messages import AIMessage, HumanMessage, ToolMessage
from model_bakery import baker

from agent.core.memory.persistent_chat_history import EMPTY_ANSWER, REFUSED_ANSWER, PersistentChatHistory
from agent.core.repositories import DjangoConversationRepository
from agent.models import Agent, Conversation, Message
from catalog.models import DataSet


@pytest.fixture
def conversation():
    user = baker.make(get_user_model())
    data_set = baker.make(DataSet)
    agent = baker.make(Agent, dataset=data_set)
    return baker.make(Conversation, user=user, data_set=data_set, agent=agent)


@pytest.mark.django_db
class TestPersistentChatHistory:
    def test_add_human_message(self, conversation):
        # Given
        history = PersistentChatHistory(
            conversation_repo=DjangoConversationRepository(Conversation),
            conversation_id=conversation.id,
        )

        # When
        history.add_message(HumanMessage(content="Hello"))

        # Then
        assert conversation.messages.count() == 1
        stored = conversation.messages.first()
        assert stored.type == Message.MessageType.HUMAN
        assert stored.text == "Hello"

    def test_add_ai_message(self, conversation):
        # Given
        history = PersistentChatHistory(
            conversation_repo=DjangoConversationRepository(Conversation),
            conversation_id=conversation.id,
        )

        # When
        history.add_message(AIMessage(content="I can help with that."))

        # Then
        stored = conversation.messages.first()
        assert stored.type == Message.MessageType.AI
        assert stored.text == "I can help with that."

    def test_add_ai_message_with_tool_calls_stored_as_intermediate_step(self, conversation):
        # Given
        history = PersistentChatHistory(
            conversation_repo=DjangoConversationRepository(Conversation),
            conversation_id=conversation.id,
        )
        message = AIMessage(
            content="",
            tool_calls=[{"id": "call_abc", "name": "search_products", "args": {"query": "shoes"}}],
        )

        # When
        history.add_message(message)

        # Then
        stored = conversation.messages.first()
        assert stored.type == Message.MessageType.INTERMEDIATE_STEP
        assert stored.function_name == "search_products"
        assert stored.tool_call_id == "call_abc"
        assert stored.tool_call_args == {"query": "shoes"}
        assert stored.text == ""

    def test_tool_calls_are_rebuilt_with_their_args(self, conversation):
        # Given
        history = PersistentChatHistory(
            conversation_repo=DjangoConversationRepository(Conversation),
            conversation_id=conversation.id,
        )
        history.add_message(AIMessage(
            content="",
            tool_calls=[{"id": "call_abc", "name": "search_products", "args": {"query": "shoes"}}],
        ))

        # When
        rebuilt = history.messages[0]

        # Then
        assert rebuilt.content == ""
        assert rebuilt.tool_calls[0]["args"] == {"query": "shoes"}

    def test_narration_is_kept_once_on_the_first_of_parallel_tool_calls(self, conversation):
        # Given
        history = PersistentChatHistory(
            conversation_repo=DjangoConversationRepository(Conversation),
            conversation_id=conversation.id,
        )
        message = AIMessage(
            content="Let me check both.",
            tool_calls=[
                {"id": "call_1", "name": "search_products", "args": {}},
                {"id": "call_2", "name": "search_documents", "args": {}},
            ],
        )
        results = [
            ToolMessage(content="3 products", tool_call_id="call_1", name="search_products"),
            ToolMessage(content="2 documents", tool_call_id="call_2", name="search_documents"),
        ]

        # When
        history.add_messages([message, *results])
        rebuilt = [m for m in history.messages if isinstance(m, AIMessage)]

        # Then
        assert [m.content for m in rebuilt] == ["Let me check both.", ""]

    def test_a_message_added_directly_keeps_its_narration_once(self, conversation):
        # Given
        history = PersistentChatHistory(
            conversation_repo=DjangoConversationRepository(Conversation),
            conversation_id=conversation.id,
        )
        message = AIMessage(
            content="Let me check both.",
            tool_calls=[
                {"id": "call_1", "name": "search_products", "args": {}},
                {"id": "call_2", "name": "search_documents", "args": {}},
            ],
        )

        # When
        history.add_message(message)

        # Then
        steps = conversation.messages.filter(type=Message.MessageType.INTERMEDIATE_STEP).order_by("id")
        assert [m.text for m in steps] == ["Let me check both.", ""]

    def test_whitespace_only_narration_is_saved_empty(self, conversation):
        # Given
        history = PersistentChatHistory(
            conversation_repo=DjangoConversationRepository(Conversation),
            conversation_id=conversation.id,
        )
        message = AIMessage(content="\n\n", tool_calls=[{"id": "call_1", "name": "search_products", "args": {}}])

        # When
        history.add_message(message)

        # Then
        assert conversation.messages.get(type=Message.MessageType.INTERMEDIATE_STEP).text == ""

    def test_add_tool_message_stored_as_function(self, conversation):
        # Given
        history = PersistentChatHistory(
            conversation_repo=DjangoConversationRepository(Conversation),
            conversation_id=conversation.id,
        )

        # When
        history.add_message(ToolMessage(content="Found 3 products", tool_call_id="call_abc", name="search_products"))

        # Then
        stored = conversation.messages.first()
        assert stored.type == Message.MessageType.FUNCTION
        assert stored.text == "Found 3 products"
        assert stored.function_name == "search_products"
        assert stored.tool_call_id == "call_abc"

    def test_messages_property_basic_order(self, conversation):
        # Given
        history = PersistentChatHistory(
            conversation_repo=DjangoConversationRepository(Conversation),
            conversation_id=conversation.id,
        )
        history.add_message(HumanMessage(content="Message 1"))
        history.add_message(AIMessage(content="Message 2"))

        # When
        messages = history.messages

        # Then
        assert len(messages) == 2
        assert isinstance(messages[0], HumanMessage)
        assert messages[0].content == "Message 1"
        assert isinstance(messages[1], AIMessage)
        assert messages[1].content == "Message 2"

    def test_messages_property_reconstructs_tool_call_pair(self, conversation):
        # Given
        history = PersistentChatHistory(
            conversation_repo=DjangoConversationRepository(Conversation),
            conversation_id=conversation.id,
        )
        synth_id = "call_xyz"
        history.add_message(HumanMessage(content="Find me shoes"))
        history.add_message(
            AIMessage(
                content="",
                tool_calls=[{"id": synth_id, "name": "search_products", "args": {}}],
            )
        )
        history.add_message(
            ToolMessage(
                content="Found 3 shoes",
                tool_call_id=synth_id,
                name="search_products",
            )
        )
        history.add_message(AIMessage(content="I found 3 shoes for you."))

        # When
        messages = history.messages

        # Then
        assert len(messages) == 4
        assert isinstance(messages[0], HumanMessage)
        assert isinstance(messages[1], AIMessage)
        assert len(messages[1].tool_calls) == 1
        assert messages[1].tool_calls[0]["name"] == "search_products"
        assert isinstance(messages[2], ToolMessage)
        assert messages[2].content == "Found 3 shoes"
        assert messages[2].tool_call_id == messages[1].tool_calls[0]["id"]
        assert isinstance(messages[3], AIMessage)
        assert messages[3].content == "I found 3 shoes for you."

    def test_messages_property_preserves_stored_tool_call_ids(self, conversation):
        # Given
        history = PersistentChatHistory(
            conversation_repo=DjangoConversationRepository(Conversation),
            conversation_id=conversation.id,
        )
        # Two tool call turns with distinct IDs
        for i in range(2):
            history.add_message(HumanMessage(content=f"Question {i}"))
            history.add_message(
                AIMessage(
                    content="",
                    tool_calls=[{"id": f"call_{i}", "name": "search_products", "args": {}}],
                )
            )
            history.add_message(ToolMessage(content=f"Result {i}", tool_call_id=f"call_{i}", name="search_products"))
            history.add_message(AIMessage(content=f"Answer {i}"))

        # When
        messages = history.messages
        ai_with_tool_calls = [m for m in messages if isinstance(m, AIMessage) and m.tool_calls]
        tool_messages = [m for m in messages if isinstance(m, ToolMessage)]

        # Then — stored IDs are round-tripped correctly and paired consistently
        assert len(ai_with_tool_calls) == 2
        assert len(tool_messages) == 2
        assert ai_with_tool_calls[0].tool_calls[0]["id"] == "call_0"
        assert tool_messages[0].tool_call_id == "call_0"
        assert ai_with_tool_calls[1].tool_calls[0]["id"] == "call_1"
        assert tool_messages[1].tool_call_id == "call_1"

    def test_messages_property_returns_only_messages_after_the_summary(self, conversation):
        # Given
        history = PersistentChatHistory(
            conversation_repo=DjangoConversationRepository(Conversation),
            conversation_id=conversation.id,
        )
        history.add_message(HumanMessage(content="Summarized"))
        history.add_message(AIMessage(content="Summarized too"))
        history.add_message(HumanMessage(content="Still verbatim"))
        summarized_up_to = conversation.messages.order_by("id")[1].id
        Conversation.objects.filter(id=conversation.id).update(last_summarized_message_id=summarized_up_to)

        # When
        messages = history.messages

        # Then
        assert [m.content for m in messages] == ["Still verbatim"]
        assert len(history.messages_after(None)) == 3

    def test_clear(self, conversation):
        # Given
        history = PersistentChatHistory(
            conversation_repo=DjangoConversationRepository(Conversation),
            conversation_id=conversation.id,
        )
        history.add_message(HumanMessage(content="You will be deleted"))

        # When
        history.clear()

        # Then
        assert conversation.messages.count() == 0

    def test_messages_property_handles_system_messages(self, conversation):
        # Given
        history = PersistentChatHistory(
            conversation_repo=DjangoConversationRepository(Conversation),
            conversation_id=conversation.id,
        )
        conversation.messages.create(type="notice", text="An error occurred")

        # When
        messages = history.messages

        # Then
        assert len(messages) == 1
        assert isinstance(messages[0], AIMessage)
        assert messages[0].content == "[Notice shown to the user: An error occurred]"
        assert messages[0].additional_kwargs == {"origin": "notice"}

    def test_messages_property_excludes_failed_messages(self, conversation):
        # Given
        history = PersistentChatHistory(
            conversation_repo=DjangoConversationRepository(Conversation),
            conversation_id=conversation.id,
        )
        history.add_message(HumanMessage(content="Will fail"))
        conversation.messages.filter(type=Message.MessageType.HUMAN).update(answer_failed=True)
        history.add_message(HumanMessage(content="Will succeed"))

        # When
        messages = history.messages

        # Then
        assert len(messages) == 1
        assert messages[0].content == "Will succeed"


REFUSALS = [
    AIMessage(content=[], response_metadata={"stop_reason": "refusal"}),
    AIMessage(content="Here is how to", response_metadata={"stop_reason": "refusal"}),
    AIMessage(content="", response_metadata={"finish_reason": "content_filter"}),
    AIMessage(content="", response_metadata={"finish_reason": "SAFETY"}),
    AIMessage(content="", additional_kwargs={"refusal": "I can't assist with that."}),
    AIMessage(content=[{"type": "refusal", "refusal": "I can't assist with that."}]),
]
REFUSAL_IDS = [
    "anthropic refusal",
    "anthropic refusal after partial text",
    "content filter",
    "gemini safety block",
    "openai refusal",
    "openai responses api refusal",
]


@pytest.mark.django_db
class TestPersistentChatHistoryFinalAnswer:
    @pytest.fixture
    def history(self, conversation):
        return PersistentChatHistory(
            conversation_repo=DjangoConversationRepository(Conversation),
            conversation_id=conversation.id,
        )

    def test_a_normal_answer_is_stored_as_is(self, history, conversation):
        # When
        history.add_messages([HumanMessage(content="Hi"), AIMessage(content="It's 14:05.")])

        # Then
        assert list(conversation.messages.order_by("id").values_list("text", "answer_failed")) == [
            ("Hi", False),
            ("It's 14:05.", False),
        ]

    @pytest.mark.parametrize("refusal", REFUSALS, ids=REFUSAL_IDS)
    def test_a_refused_turn_is_stored_as_failed_with_an_answer_that_says_so(self, history, conversation, refusal):
        # When
        history.add_messages([HumanMessage(content="Hi"), refusal])

        # Then
        assert list(conversation.messages.order_by("id").values_list("text", "answer_failed")) == [
            ("Hi", True),
            (REFUSED_ANSWER, True),
        ]

    def test_a_refused_turn_with_tool_calls_is_stored_as_failed_entirely(self, history, conversation):
        # When
        history.add_messages(
            [
                HumanMessage(content="Hi"),
                AIMessage(content="", tool_calls=[{"id": "call_1", "name": "search", "args": {}}]),
                ToolMessage(content="[]", tool_call_id="call_1", name="search"),
                AIMessage(content=[], response_metadata={"stop_reason": "refusal"}),
            ]
        )

        # Then
        assert not conversation.messages.filter(answer_failed=False).exists()
        assert conversation.messages.count() == 4

    def test_a_refused_turn_is_left_out_of_the_next_turns_history(self, history):
        # Given
        history.add_messages([HumanMessage(content="Hi"), AIMessage(content="Hello!")])
        history.add_messages([HumanMessage(content="Refused request"), REFUSALS[0]])

        # When
        messages = history.messages

        # Then
        assert [m.text for m in messages] == ["Hi", "Hello!"]

    def test_an_empty_answer_asks_to_rephrase(self, history, conversation):
        # When
        history.add_messages([HumanMessage(content="Hi"), AIMessage(content="")])

        # Then
        assert list(conversation.messages.order_by("id").values_list("text", "answer_failed")) == [
            ("Hi", False),
            (EMPTY_ANSWER, False),
        ]

    def test_failure_midway_stores_nothing(self, conversation, monkeypatch):
        history = PersistentChatHistory(
            conversation_repo=DjangoConversationRepository(Conversation),
            conversation_id=conversation.id,
        )
        original_store = history._store
        calls = []

        def failing_second_store(message, answer_failed):
            calls.append(message)
            if len(calls) == 2:
                raise RuntimeError("interrupted")
            original_store(message, answer_failed)

        monkeypatch.setattr(history, "_store", failing_second_store)
        with pytest.raises(RuntimeError):
            history.add_messages([HumanMessage(content="first"), AIMessage(content="second")])
        assert conversation.messages.count() == 0
