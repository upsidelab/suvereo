from suvereo_common.always_on_agent import NonEmptyReplyValidator
from suvereo_common.response_validation import (
    BaseResponseValidator,
    ToolScratchpad,
    ValidatorFailureResponse,
    ValidatorSuccessResponse,
    find_first_failure,
)


class MarkerRecordedValidator(BaseResponseValidator[dict]):
    def validate(self, response, context, tool_scratchpad):
        if tool_scratchpad.read("marker") is not None:
            return ValidatorSuccessResponse()
        return ValidatorFailureResponse(feedback="Record the marker.")


class ContextMentionedValidator(BaseResponseValidator[dict]):
    def validate(self, response, context, tool_scratchpad):
        if str(context["order_id"]) in response:
            return ValidatorSuccessResponse()
        return ValidatorFailureResponse(feedback="Mention the order id.")


def test_no_validators_means_no_failure():
    assert find_first_failure([], "reply", {}, ToolScratchpad()) is None


def test_all_passing_validators_return_none():
    scratchpad = ToolScratchpad()
    scratchpad.record("marker", True)
    assert find_first_failure([NonEmptyReplyValidator, MarkerRecordedValidator], "reply", {}, scratchpad) is None


def test_returns_the_first_failure_and_skips_the_rest():
    failure = find_first_failure([NonEmptyReplyValidator, MarkerRecordedValidator], "  ", {}, ToolScratchpad())
    assert failure.feedback == NonEmptyReplyValidator.FEEDBACK_MESSAGE


def test_validators_see_the_context():
    assert find_first_failure([ContextMentionedValidator], "order 7", {"order_id": 7}, ToolScratchpad()) is None
    failure = find_first_failure([ContextMentionedValidator], "nothing", {"order_id": 7}, ToolScratchpad())
    assert failure.retry_needed


def test_validators_read_what_tools_recorded():
    scratchpad = ToolScratchpad()
    assert MarkerRecordedValidator().validate("", {}, scratchpad).feedback == "Record the marker."
    scratchpad.record("marker", True)
    assert MarkerRecordedValidator().validate("", {}, scratchpad).validation_successful


def test_old_import_paths_still_work():
    from suvereo_common.agentic_execution import ToolScratchpad as LegacyScratchpad
    from suvereo_common.agentic_execution import ValidatorResponse as LegacyResponse
    from suvereo_common.agentic_execution.memory import ToolScratchpad as LegacyMemoryScratchpad
    from suvereo_common.response_validation import ValidatorResponse

    assert LegacyScratchpad is LegacyMemoryScratchpad is ToolScratchpad
    assert LegacyResponse is ValidatorResponse
