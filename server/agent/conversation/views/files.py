import os
from typing import Any

from django.conf import settings
from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404
from drf_yasg import openapi
from drf_yasg.utils import swagger_auto_schema
from rest_framework import status
from rest_framework.parsers import MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from account.authorization import PERMISSIONS, has_dataset_perm
from agent.conversation.serializers import FileUploadTaskResponseSerializer, SupportedFileTypesSerializer
from agent.conversation.tasks import process_file_upload_task
from agent.conversation.views.access import get_conversation_to_write_to
from agent.models import Conversation

# A conversation file never changes once saved, so the browser can keep it instead of downloading it on every load.
CACHE_CONTROL = "private, max-age=86400"


class ConversationFileUploadView(APIView):
    parser_classes = (MultiPartParser,)
    permission_classes = [IsAuthenticated]

    @swagger_auto_schema(
        operation_description="Upload a single file to conversation asynchronously.",
        manual_parameters=[
            openapi.Parameter(
                "file", openapi.IN_FORM, description="File to upload", type=openapi.TYPE_FILE, required=True
            )
        ],
        responses={202: FileUploadTaskResponseSerializer()},
    )
    def post(self, request: Request, conversation_id: int, *args: Any, **kwargs: Any) -> Response:
        conversation = get_conversation_to_write_to(self, conversation_id)

        if not has_dataset_perm(request.user, PERMISSIONS.CONVERSATION.CONVERSE, conversation.data_set):
            # 403, not 404 - same reasoning as ConversationView.post.
            self.permission_denied(request)
        if conversation.agent.deleted_at is not None or not conversation.is_interactive:
            return Response({"detail": "Conversation locked."}, status=status.HTTP_400_BAD_REQUEST)

        if not conversation.agent.file_upload:
            return Response(
                {"detail": "This conversation's agent does not accept file uploads."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if "file" not in request.FILES:
            return Response({"error": "No file provided"}, status=status.HTTP_400_BAD_REQUEST)

        file = request.FILES["file"]
        file_extension = os.path.splitext(file.name)[1].lower()
        supported_extensions = []
        for extensions_tuple in settings.FILE_PARSER_CLASSES:
            supported_extensions.extend(extensions_tuple)

        if file_extension not in supported_extensions:
            return Response(
                {
                    "error": f"File type {file_extension} is not supported. Supported types: {', '.join(supported_extensions)}"
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        file_content = file.read()
        filename = file.name
        content_type = getattr(file, "content_type", "")

        task = process_file_upload_task.apply_async(
            kwargs={
                "conversation_id": conversation_id,
                "file_content": file_content,
                "filename": filename,
                "content_type": content_type,
            }
        )

        response_data = {"task_id": task.id}
        response_serializer = FileUploadTaskResponseSerializer(data=response_data)
        response_serializer.is_valid(raise_exception=True)

        return Response(
            response_serializer.validated_data,
            status=status.HTTP_202_ACCEPTED,
        )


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


class SupportedFileTypesView(APIView):
    permission_classes = [IsAuthenticated]

    @swagger_auto_schema(
        operation_description="Get list of supported file types for upload",
        responses={200: SupportedFileTypesSerializer()},
    )
    def get(self, request: Request) -> Response:
        supported_extensions = []
        for extensions_tuple in settings.FILE_PARSER_CLASSES:
            supported_extensions.extend(extensions_tuple)

        response_data = {"supported_extensions": supported_extensions}

        serializer = SupportedFileTypesSerializer(data=response_data)
        serializer.is_valid(raise_exception=True)

        return Response(serializer.validated_data, status=status.HTTP_200_OK)
