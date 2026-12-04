from suvereo_common.agentic_execution.memory import ToolScratchpad
from suvereo_common.agentic_execution.validators import (
    ValidatorFailureResponse,
    ValidatorResponse,
    ValidatorSuccessResponse,
)
from suvereo_common.always_on_agent.validators.base import BaseTurnValidator


class NonEmptyReplyValidator(BaseTurnValidator):
    """Requires a conversational turn to end with a non-empty reply."""

    FEEDBACK_MESSAGE = "Your reply is empty. Answer the message."

    def validate(self, reply: str, tool_scratchpad: ToolScratchpad) -> ValidatorResponse:
        """Fail when the reply is blank."""
        if reply.strip():
            return ValidatorSuccessResponse()
        return ValidatorFailureResponse(feedback=self.FEEDBACK_MESSAGE)
