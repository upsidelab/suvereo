from suvereo_common.response_validation import (
    BaseResponseValidator,
    ToolScratchpad,
    ValidatorFailureResponse,
    ValidatorResponse,
    ValidatorSuccessResponse,
)


class NonEmptyReplyValidator(BaseResponseValidator[dict]):
    """Requires a conversational turn to end with a non-empty reply."""

    FEEDBACK_MESSAGE = "Your reply is empty. Answer the message."

    def validate(self, response: str, context: dict, tool_scratchpad: ToolScratchpad) -> ValidatorResponse:
        """Fail when the reply is blank."""
        if response.strip():
            return ValidatorSuccessResponse()
        return ValidatorFailureResponse(feedback=self.FEEDBACK_MESSAGE)
