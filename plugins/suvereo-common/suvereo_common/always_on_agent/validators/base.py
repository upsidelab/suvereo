from abc import ABC, abstractmethod

from suvereo_common.agentic_execution.memory import ToolScratchpad
from suvereo_common.agentic_execution.validators import ValidatorResponse


class BaseTurnValidator(ABC):
    """Rule checked after a turn. A failing rule is fed back to the agent and the turn is retried.

    Attach validators to an event type through ``VALIDATORS``. The responses follow the agentic execution
    validators: ``retry_needed=False`` fails the turn without a retry.
    """

    @abstractmethod
    def validate(self, reply: str, tool_scratchpad: ToolScratchpad) -> ValidatorResponse:
        """Check the turn's reply and what its tools recorded."""
