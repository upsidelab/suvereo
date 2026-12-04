from collections.abc import Iterable
from typing import TypeVar

from suvereo_common.response_validation.base_response_validator import BaseResponseValidator
from suvereo_common.response_validation.tool_scratchpad import ToolScratchpad
from suvereo_common.response_validation.validator_response import ValidatorResponse

ContextT = TypeVar("ContextT")


def find_first_failure(
    validators: Iterable[type[BaseResponseValidator[ContextT]]],
    response: str,
    context: ContextT,
    tool_scratchpad: ToolScratchpad,
) -> ValidatorResponse | None:
    """Run the validators in order and return the first failing response, or ``None`` when all pass."""
    for validator_class in validators:
        result = validator_class().validate(response, context, tool_scratchpad)
        if not result.validation_successful:
            return result
    return None
