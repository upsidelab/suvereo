from suvereo_common.response_validation import (
    BaseResponseValidator,
    ToolScratchpad,
    ValidatorFailureResponse,
    ValidatorResponse,
    ValidatorSuccessResponse,
)


class ToolCalledValidator(BaseResponseValidator[dict]):
    """Requires a tool to have recorded a result on the scratchpad during the turn.

    Subclass with ``TOOL_NAME`` set, e.g. to require a silent turn to call its outbound tool.
    """

    TOOL_NAME: str

    def validate(self, response: str, context: dict, tool_scratchpad: ToolScratchpad) -> ValidatorResponse:
        """Fail when the tool recorded nothing."""
        if tool_scratchpad.read(self.TOOL_NAME) is not None:
            return ValidatorSuccessResponse()
        return ValidatorFailureResponse(feedback=f"You must call the `{self.TOOL_NAME}` tool before ending the turn.")
