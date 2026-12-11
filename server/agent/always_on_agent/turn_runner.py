import logging

from agent.always_on_agent.inbox_queue import render_event
from agent.always_on_agent.registry import AlwaysOnAgentDefinitionRegistry
from agent.conversation.manager import ConversationManager
from agent.core.agents.config_overrides import AgentConfigOverrides
from agent.models import AlwaysOnAgentEvent, AlwaysOnAgentTurn, Message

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
            turn.mark_done()
        return turn

    @staticmethod
    def _handle(event: AlwaysOnAgentEvent, turn: AlwaysOnAgentTurn) -> None:
        conversation = event.instance.conversation
        definition = AlwaysOnAgentDefinitionRegistry().get_by_key(event.instance.always_on_agent_key)
        last_message_id = conversation.messages.order_by("-id").values_list("id", flat=True).first() or 0
        try:
            ConversationManager().get_answer(
                conversation,
                render_event(event),
                streaming=False,
                overrides=AgentConfigOverrides(system_prompt=definition.SYSTEM_PROMPT, tools=definition.TOOLS),
            )
        finally:
            produced = conversation.messages.filter(id__gt=last_message_id)
            event_message = produced.filter(type=Message.MessageType.HUMAN).order_by("id").first()
            if event_message is not None:
                event_message.type = Message.MessageType.EVENT
                event_message.save(update_fields=["type"])
            produced.update(turn=turn)
