from agent.core.callbacks import BaseWebSocketHandler
from agent.models import Conversation, Message


def announce_reply(conversation: Conversation) -> None:
    reply = conversation.messages.filter(type=Message.MessageType.AI).order_by("-id").first()
    if reply is None:
        return
    BaseWebSocketHandler(conversation_id=conversation.pk).send_message(
        {"type": "chat_message", "event": "message_created", "answer_id": reply.pk, "answer_text": reply.text}
    )
