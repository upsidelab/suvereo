from typing import Any

from django.db.models import OuterRef, Prefetch, QuerySet, Subquery
from django.shortcuts import get_object_or_404
from drf_yasg import openapi
from drf_yasg.utils import swagger_auto_schema
from rest_framework import status
from rest_framework.generics import ListAPIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from account.authorization import PERMISSIONS, enforce_dataset_scoped_permission, has_dataset_perm
from agent.conversation.manager import ConversationManager
from agent.conversation.serializers import (
    AskQuestionSerializer,
    ConversationContentSerializer,
    ConversationCreationSerializer,
    ConversationSerializer,
)
from agent.conversation.services import ConversationFileMessageService
from agent.conversation.tasks import respond_to_user_message_task
from agent.conversation.turn_lock import ConversationTurnLock
from agent.conversation.views.access import get_conversation_to_write_to
from agent.core.registries.language_models import LanguageModelRegistry
from agent.core.repositories import DjangoDataSetRepository
from agent.models import AgenticExecution, Conversation, Message
from agent.models.agent import Agent
from agent.models.conversation import ConversationFile
from catalog.models import DataSet


class ConversationView(APIView):
    permission_classes = [IsAuthenticated]
    """
    View to retrieve details of an existing conversation.
    """

    @swagger_auto_schema(
        operation_description="Retrieve details of a conversation",
        manual_parameters=[
            openapi.Parameter(
                "conversation_id", openapi.IN_PATH, description="ID of the conversation", type=openapi.TYPE_INTEGER
            )
        ],
        responses={200: ConversationContentSerializer()},
    )
    def get(self, request: Request, conversation_id: int) -> Response:
        visible_run = AgenticExecution.objects.visible_to(request.user).filter(conversation=OuterRef("pk"))
        conversation = get_object_or_404(
            Conversation.objects.select_related("agent", "user")
            .annotate(visible_agentic_execution_id=Subquery(visible_run.values("id")[:1]))
            .prefetch_related(
                Prefetch(
                    "messages",
                    queryset=Message.objects.readable()
                    .select_related("file")
                    .defer("file__llm_content")
                    .order_by("id"),
                )
            )
            .visible_to(request.user),
            id=conversation_id,
        )
        serializer = ConversationContentSerializer(conversation)
        return Response(serializer.data, status=status.HTTP_200_OK)

    @swagger_auto_schema(
        operation_description="Ask a question in a conversation",
        request_body=AskQuestionSerializer,
    )
    def post(self, request: Request, conversation_id: int) -> Response:
        conversation = get_conversation_to_write_to(self, conversation_id)
        serializer = AskQuestionSerializer(data=request.data, context={"conversation_id": conversation_id})
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        if not has_dataset_perm(request.user, PERMISSIONS.CONVERSATION.CONVERSE, conversation.data_set):
            # 403 rather than the 404-obscuring enforce_dataset_scoped_permission: the owner-scoped
            # fetch above already means this caller legitimately knows the dataset exists.
            self.permission_denied(request)
        if conversation.agent.deleted_at is not None or not conversation.is_interactive:
            return Response({"detail": "Conversation locked."}, status=status.HTTP_400_BAD_REQUEST)

        turn_lock = ConversationTurnLock(conversation_id)
        if not turn_lock.acquire():
            return Response(
                {"detail": "The previous message is still being answered."}, status=status.HTTP_409_CONFLICT
            )
        try:
            if file_ids := serializer.validated_data.get("file_ids"):
                files = ConversationFile.objects.filter(
                    conversation_id=conversation_id, pk__in=file_ids, is_hidden=True
                )
                for file in files:
                    ConversationFileMessageService.create_for_file(file)
                    file.is_hidden = False
                    file.save()

            data_set_id = serializer.validated_data.get("data_set_id")
            question_message = serializer.validated_data.get("question_message")
            data_set = Conversation.objects.get(id=conversation_id).data_set
            data_set_repo = DjangoDataSetRepository(DataSet)
            language_model_provider_class = LanguageModelRegistry(data_set_repo).provider_for_dataset(data_set.id)
            streaming = language_model_provider_class.STREAMING_AVAILABLE and serializer.validated_data.get("streaming")
            task = respond_to_user_message_task.apply_async(
                kwargs={
                    "conversation_id": conversation_id,
                    "data_set_id": data_set_id,
                    "user_id": request.user.id,
                    "message": question_message,
                    "streaming": streaming,
                }
            )
        except Exception:
            turn_lock.release()
            raise

        return Response(
            {"task_id": task.id, "streaming": streaming},
            status=status.HTTP_202_ACCEPTED,
        )


class ConversationListView(ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = ConversationSerializer

    @swagger_auto_schema(
        operation_description="List conversations for a user",
        manual_parameters=[
            openapi.Parameter(
                "data_set_id", openapi.IN_QUERY, description="ID of the data set", type=openapi.TYPE_INTEGER
            ),
            openapi.Parameter("agent_id", openapi.IN_QUERY, description="ID of the agent", type=openapi.TYPE_INTEGER),
        ],
    )
    def get(self, request: Request, *args: Any, **kwargs: Any) -> Response:
        return super().get(request, *args, **kwargs)

    def get_queryset(self) -> QuerySet[Conversation]:
        user = self.request.user
        data_set_id = self.request.query_params.get("data_set_id")
        agent_id = self.request.query_params.get("agent_id")

        qs = Conversation.objects.interactive_visible_to(user)

        if data_set_id:
            qs = qs.filter(data_set_id=data_set_id)
        if agent_id:
            qs = qs.filter(agent_id=agent_id)

        return qs.order_by("-started_at")

    @swagger_auto_schema(
        operation_description="Create a new conversation",
        request_body=ConversationCreationSerializer,
        responses={201: ConversationContentSerializer()},
    )
    def post(self, request: Request) -> Response:
        input_serializer = ConversationCreationSerializer(data=request.data)
        if not input_serializer.is_valid():
            return Response(input_serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        agent = get_object_or_404(Agent, id=input_serializer.validated_data.get("agent_id"))
        enforce_dataset_scoped_permission(self, PERMISSIONS.CONVERSATION.CONVERSE, agent.dataset, obscured_model=Agent)

        conversation = ConversationManager().create_conversation(user_id=request.user.id, agent_id=agent.id)
        conversation = (
            Conversation.objects.select_related("agent", "user").prefetch_related("messages").get(pk=conversation.pk)
        )
        serializer = ConversationContentSerializer(conversation)
        return Response(serializer.data, status=status.HTTP_201_CREATED)
