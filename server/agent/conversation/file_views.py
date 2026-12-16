from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404
from drf_yasg.utils import swagger_auto_schema
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.views import APIView

from agent.models import Conversation

# A conversation file never changes once saved, so the browser can keep it instead of downloading it on every load.
CACHE_CONTROL = "private, max-age=86400"


class ConversationFileDownloadView(APIView):
    permission_classes = [IsAuthenticated]

    @swagger_auto_schema(operation_description="Download a file of a conversation the user can see")
    def get(self, request: Request, conversation_id: int, file_id: int) -> FileResponse:
        conversation = get_object_or_404(Conversation.objects.visible_to(request.user), id=conversation_id)
        conversation_file = get_object_or_404(
            conversation.files.filter(is_hidden=False).defer("llm_content"), pk=file_id
        )
        try:
            content = conversation_file.file.open("rb")
        except FileNotFoundError as e:
            raise Http404 from e
        response = FileResponse(
            content,
            as_attachment=True,
            filename=conversation_file.filename,
            content_type=conversation_file.content_type or "application/octet-stream",
        )
        response["Cache-Control"] = CACHE_CONTROL
        return response
