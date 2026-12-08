import logging

from suvereo_common.always_on_agent import TurnMode

from agent.always_on_agent.conversation import AlwaysOnConversation
from agent.always_on_agent.registry import AlwaysOnAgentDefinitionRegistry
from agent.always_on_agent.turn_messages import announce_reply
from agent.models import AlwaysOnAgentEvent, AlwaysOnAgentTurn

logger = logging.getLogger(__name__)


class TurnRunner:
    def run(self, event: AlwaysOnAgentEvent) -> AlwaysOnAgentTurn:
        turn = AlwaysOnAgentTurn.objects.create(event=event)
        try:
            self._handle(event, turn)
        except Exception as error:
            logger.exception("Turn %s of event %s failed", turn.pk, event.pk)
            turn.mark_failed(f"{type(error).__name__}: {error}")
        else:
            turn.mark_finished()
        return turn

    @staticmethod
    def _handle(event: AlwaysOnAgentEvent, turn: AlwaysOnAgentTurn) -> None:
        instance = event.instance
        definition = AlwaysOnAgentDefinitionRegistry().get_by_key(instance.always_on_agent_key)
        definition().handle_event(
            event.type, event.input, AlwaysOnConversation(instance.conversation, definition, turn)
        )
        if definition.get_event_type(event.type).TURN_MODE is TurnMode.CONVERSATIONAL:
            announce_reply(instance.conversation)
