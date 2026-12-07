from typing import Protocol

from suvereo_common.response_validation import ToolScratchpad


class AlwaysOnConversationInterface(Protocol):
    """Protocol for the conversation handle passed to ``handle_event()``.

    The server provides a concrete implementation backed by the instance's conversation. Each ``ask()`` call
    appends a message, runs a full agent turn (including tool calls) and returns the agent's final text.
    """

    def ask(self, message: str, streaming: bool) -> str:
        """Send a message to the agent and return its response.

        Args:
            message: The message to append to the conversation.
            streaming: Whether the reply is streamed to whoever has the instance open.

        Returns:
            The agent's text response after completing its tool-call loop.
        """
        ...

    @property
    def tool_scratchpad(self) -> ToolScratchpad:
        """Shared store that tools write to and validators read from during the event's turn."""
        ...
