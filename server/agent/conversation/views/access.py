from django.shortcuts import get_object_or_404
from rest_framework.views import APIView

from agent.models import Conversation


def get_conversation_to_write_to(view: APIView, conversation_id: int) -> Conversation:
    conversation = get_object_or_404(Conversation.objects.visible_to(view.request.user), id=conversation_id)
    if conversation.user != view.request.user:
        view.permission_denied(view.request, message="Only the owner of a conversation can send messages to it.")
    return conversation
