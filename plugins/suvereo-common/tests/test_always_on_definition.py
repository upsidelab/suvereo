import pytest
from pydantic import BaseModel
from suvereo_common.always_on_agent import (
    BaseAlwaysOnAgentDefinition,
    BaseAlwaysOnEventType,
    EventTypeNotAcceptedError,
    InvalidEventInputError,
    NonEmptyReplyValidator,
    TurnValidationError,
    UserMessageEventType,
)
from suvereo_common.config import AgentConfigWithDefaults
from suvereo_common.response_validation import (
    BaseResponseValidator,
    ToolScratchpad,
    ValidatorFailureResponse,
    ValidatorSuccessResponse,
)


class OrderInput(BaseModel):
    order_id: int
    note: str = "none"


class MarkerRecordedValidator(BaseResponseValidator[dict]):
    def validate(self, response, context, tool_scratchpad):
        if tool_scratchpad.read("marker") is not None:
            return ValidatorSuccessResponse()
        return ValidatorFailureResponse(feedback="Record the marker.")


class BlockingValidator(BaseResponseValidator[dict]):
    def validate(self, response, context, tool_scratchpad):
        return ValidatorFailureResponse(feedback="Cannot be fixed.", retry_needed=False)


class SilentOrder(BaseAlwaysOnEventType):
    TYPE = "order.created"
    INPUT_TYPE = OrderInput
    VALIDATORS = [MarkerRecordedValidator]

    @classmethod
    def event_prompt(cls, input):
        return f"A new order arrived: {input['order_id']}"


class BlockedOrder(SilentOrder):
    TYPE = "order.blocked"
    VALIDATORS = [BlockingValidator]


class Definition(BaseAlwaysOnAgentDefinition):
    ALWAYS_ON_AGENT_KEY = "orders"
    AGENT_KEY = "agent"
    NAME = "Orders"
    ACCEPTED_EVENT_TYPES = [SilentOrder, BlockedOrder, UserMessageEventType]


class FakeConversation:
    def __init__(self, replies, record_marker_on=None):
        self.asked = []
        self._replies = list(replies)
        self._record_marker_on = record_marker_on
        self.tool_scratchpad = ToolScratchpad()

    def ask(self, message):
        self.asked.append(message)
        if self._record_marker_on == len(self.asked):
            self.tool_scratchpad.record("marker", True)
        return self._replies.pop(0)


class TestRenderEvent:
    def test_renders_the_event_prompt(self):
        assert Definition.render_event("order.created", {"order_id": 1}) == "A new order arrived: 1"

    def test_definition_can_frame_events(self):
        class Framed(Definition):
            @classmethod
            def render_event(cls, event_type, input):
                return f"[event]{super().render_event(event_type, input)}[/event]"

        assert Framed().handle_event("user.message", {"text": "hi"}, FakeConversation(["ok"])) == "ok"

    def test_unknown_event_type_cannot_be_rendered(self):
        with pytest.raises(EventTypeNotAcceptedError):
            Definition.render_event("other.happened", {})


class TestHandleEvent:
    def test_asks_with_the_rendered_event_and_returns_the_response(self):
        conversation = FakeConversation(["done"], record_marker_on=1)

        response = Definition().handle_event("order.created", {"order_id": 7}, conversation)

        assert response == "done"
        assert len(conversation.asked) == 1
        assert conversation.asked[0] == "A new order arrived: 7"

    def test_user_message_is_asked_as_its_text(self):
        conversation = FakeConversation(["hello"])

        Definition().handle_event("user.message", {"text": " hi "}, conversation)

        assert conversation.asked == ["hi"]

    def test_failed_validator_feeds_back_and_retries(self):
        conversation = FakeConversation(["first", "second"], record_marker_on=2)

        response = Definition().handle_event("order.created", {"order_id": 7}, conversation)

        assert response == "second"
        assert conversation.asked[1] == "Record the marker."

    def test_fails_when_validation_never_passes(self):
        conversation = FakeConversation(["a", "b", "c"])

        with pytest.raises(TurnValidationError, match="after 2 retries"):
            Definition().handle_event("order.created", {"order_id": 7}, conversation)

        assert len(conversation.asked) == Definition.MAX_RETRIES + 1

    def test_non_retryable_failure_stops_at_once(self):
        conversation = FakeConversation(["a", "b"])

        with pytest.raises(TurnValidationError, match="Cannot be fixed."):
            Definition().handle_event("order.blocked", {"order_id": 7}, conversation)

        assert len(conversation.asked) == 1

    def test_empty_reply_to_a_user_message_is_retried(self):
        conversation = FakeConversation(["  ", "an answer"])

        assert Definition().handle_event("user.message", {"text": "hi"}, conversation) == "an answer"
        assert conversation.asked[1] == NonEmptyReplyValidator.FEEDBACK_MESSAGE

    def test_rejects_a_type_the_definition_does_not_list(self):
        with pytest.raises(EventTypeNotAcceptedError):
            Definition().handle_event("other.happened", {}, FakeConversation([]))
