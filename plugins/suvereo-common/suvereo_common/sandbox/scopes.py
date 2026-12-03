from typing import Any


def conversation_scope(conversation_id: Any) -> str:
    """The sandbox scope of a conversation."""
    return f"conversation:{conversation_id}"


def execution_scope(execution_id: Any) -> str:
    """The sandbox scope of an agentic execution."""
    return f"execution:{execution_id}"
