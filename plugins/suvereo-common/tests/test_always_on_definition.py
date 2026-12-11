import pytest
from pydantic import BaseModel
from suvereo_common.always_on_agent import (
    BaseAlwaysOnAgentDefinition,
    BaseAlwaysOnEventType,
    EventTypeNotAcceptedError,
    InvalidEventPayloadError,
    NonEmptyReplyValidator,
    TurnMode,
    TurnValidationError,
    UserMessageEventType,
)
from suvereo_common.response_validation import (
    BaseResponseValidator,
    ToolScratchpad,
    ValidatorFailureResponse,
    ValidatorSuccessResponse,
)


class OrderPayload(BaseModel):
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
    PAYLOAD_SCHEMA = OrderPayload
    TURN_MODE = TurnMode.SILENT
    TURN_PROMPT = "A new order arrived."
    VALIDATORS = [MarkerRecordedValidator]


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

    def ask(self, message, streaming):
        self.asked.append((message, streaming))
        if self._record_marker_on == len(self.asked):
            self.tool_scratchpad.record("marker", True)
        return self._replies.pop(0)


class TestValidateEvent:
    def test_returns_the_payload_as_the_schema_parses_it(self):
        assert Definition.validate_event("order.created", {"order_id": 7}) == {"order_id": 7, "note": "none"}

    def test_rejects_a_type_the_definition_does_not_list(self):
        with pytest.raises(EventTypeNotAcceptedError):
            Definition.validate_event("other.happened", {})

    def test_rejects_an_invalid_payload_and_reports_why(self):
        with pytest.raises(InvalidEventPayloadError) as error:
            Definition.validate_event("order.created", {"order_id": "abc"})

        assert error.value.errors[0]["loc"] == ("order_id",)

    def test_get_event_type_finds_listed_types_only(self):
        assert Definition.get_event_type("order.created") is SilentOrder
        assert Definition.get_event_type("other.happened") is None


class TestHandleEvent:
    def test_asks_with_the_rendered_event_and_returns_the_response(self):
        conversation = FakeConversation(["done"], record_marker_on=1)

        response = Definition().handle_event("order.created", {"order_id": 7}, conversation)

        assert response == "done"
        assert len(conversation.asked) == 1
        message, streaming = conversation.asked[0]
        assert "A new order arrived." in message
        assert streaming is False

    def test_conversational_events_are_streamed(self):
        conversation = FakeConversation(["hello"])

        Definition().handle_event("user.message", {"text": "hi"}, conversation)

        assert conversation.asked == [("hi", True)]

    def test_failed_validator_feeds_back_and_retries(self):
        conversation = FakeConversation(["first", "second"], record_marker_on=2)

        response = Definition().handle_event("order.created", {"order_id": 7}, conversation)

        assert response == "second"
        assert conversation.asked[1] == ("Record the marker.", False)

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
        assert conversation.asked[1] == (NonEmptyReplyValidator.FEEDBACK_MESSAGE, True)

    def test_rejects_a_type_the_definition_does_not_list(self):
        with pytest.raises(EventTypeNotAcceptedError):
            Definition().handle_event("other.happened", {}, FakeConversation([]))
