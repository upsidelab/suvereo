def conversation_scope(conversation_id: int) -> str:
    return f"conversation:{conversation_id}"


def execution_scope(execution_id: int) -> str:
    return f"execution:{execution_id}"
