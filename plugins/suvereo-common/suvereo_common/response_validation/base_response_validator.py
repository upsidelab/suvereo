from abc import ABC, abstractmethod
from typing import Generic, TypeVar

from suvereo_common.response_validation.tool_scratchpad import ToolScratchpad
from suvereo_common.response_validation.validator_response import ValidatorResponse

ContextT = TypeVar("ContextT")


class BaseResponseValidator(ABC, Generic[ContextT]):
    """Pluggable validator that inspects a single LLM response string.

    The shared base of every kind of response validation: agentic executions (``BaseExecutionValidator``) and
    always-on turns. ``ContextT`` is whatever the run was started with: the execution input, or the event payload.

    ``tool_scratchpad`` holds what tools explicitly recorded during the run, not just the final text. This is an
    opt-in contract: only tools that record on it contribute data. A validator that does not need it can ignore it.
    """

    @abstractmethod
    def validate(self, response: str, context: ContextT, tool_scratchpad: ToolScratchpad) -> ValidatorResponse:
        """Inspect the LLM response and return a structured result."""
