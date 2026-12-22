from typing import Any

from django.db.models import QuerySet
from django.db.models.functions import Lower
from drf_yasg import openapi
from drf_yasg.utils import swagger_auto_schema
from rest_framework.generics import ListAPIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response

from agent.conversation.filters import ConversationAgentFilter
from agent.conversation.serializers import ConversationAgentSerializer
from agent.models import Agent, Conversation


class ConversationAgentListView(ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = ConversationAgentSerializer
    filterset_class = ConversationAgentFilter
    pagination_class = None

    @swagger_auto_schema(
        operation_description="List the agents of the chats the caller can see, deleted agents included, to filter "
        "the chat list by.",
        manual_parameters=[
            openapi.Parameter(
                "data_set_id", openapi.IN_QUERY, description="ID of the data set", type=openapi.TYPE_INTEGER
            ),
        ],
    )
    def get(self, request: Request, *args: Any, **kwargs: Any) -> Response:
        return super().get(request, *args, **kwargs)

    def get_queryset(self) -> QuerySet[Agent]:
        conversations = Conversation.objects.interactive_visible_to(self.request.user)
        return Agent.all_objects.filter(pk__in=conversations.values("agent_id")).order_by(Lower("name"), "id")
