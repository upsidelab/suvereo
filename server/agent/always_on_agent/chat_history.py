from typing import Any, ClassVar

from agent.core.memory import PersistentChatHistory
from agent.models import AlwaysOnAgentTurn, Message


class AlwaysOnChatHistory(PersistentChatHistory):
    turn_id: ClassVar[int]

    @classmethod
    def for_turn(cls, turn: AlwaysOnAgentTurn) -> type["AlwaysOnChatHistory"]:
        return type(cls.__name__, (cls,), {"turn_id": turn.pk})

    def _create_record(self, **fields: Any) -> Message:
        if fields.get("type") == Message.MessageType.HUMAN:
            fields["type"] = Message.MessageType.EVENT
        return super()._create_record(turn_id=self.turn_id, **fields)
