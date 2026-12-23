from typing import Any

from django.contrib.auth.base_user import AbstractBaseUser
from drf_yasg import openapi
from drf_yasg.utils import swagger_auto_schema
from rest_framework.request import Request
from rest_framework.response import Response
from utils.views.task_status import TaskStatusView

from agent.conversation.tasks import TaskType
from agent.models import Conversation
from agent.task_status.serializers import FileUploadTaskStatusSerializer, MessagePushTaskStatusSerializer


class ConversationTaskStatusView(TaskStatusView):
    def _is_result_visible(self, user: AbstractBaseUser, result: Any) -> bool:
        if not isinstance(result, dict) or result.get("task_type") != self.task_type:
            return False

        return Conversation.objects.visible_to(user).filter(id=result.get("conversation_id")).exists()


class FileUploadStatusView(ConversationTaskStatusView):
    task_type = TaskType.FILE_UPLOAD
    response_serializer_class = FileUploadTaskStatusSerializer

    @swagger_auto_schema(
        operation_description="Check the status of a file upload task",
        manual_parameters=[
            openapi.Parameter(
                "task_id", openapi.IN_PATH, description="ID of the file upload task", type=openapi.TYPE_STRING
            )
        ],
        responses={200: FileUploadTaskStatusSerializer()},
    )
    def get(self, request: Request, task_id: str, *args: Any, **kwargs: Any) -> Response:
        return super().get(request, task_id, *args, **kwargs)


class MessagePushStatusView(ConversationTaskStatusView):
    task_type = TaskType.MESSAGE_PUSH
    response_serializer_class = MessagePushTaskStatusSerializer

    @swagger_auto_schema(
        operation_description="Check the status of a message push task",
        manual_parameters=[
            openapi.Parameter(
                "task_id", openapi.IN_PATH, description="ID of the message push task", type=openapi.TYPE_STRING
            )
        ],
        responses={200: MessagePushTaskStatusSerializer()},
    )
    def get(self, request: Request, task_id: str, *args: Any, **kwargs: Any) -> Response:
        return super().get(request, task_id, *args, **kwargs)
