from typing import Any

from django.db.models import Case, OuterRef, QuerySet, Subquery, When
from django.shortcuts import get_object_or_404
from drf_yasg import openapi
from drf_yasg.utils import swagger_auto_schema
from rest_framework.exceptions import ValidationError
from rest_framework.generics import ListAPIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response

from agent.always_on_agent.pagination import AlwaysOnAgentPagination
from agent.always_on_agent.serializers import AlwaysOnAgentTurnSerializer
from agent.always_on_agent.views.access import instances_visible_to
from agent.models import AlwaysOnAgentTurn, Message


class AlwaysOnAgentTurnsView(ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = AlwaysOnAgentTurnSerializer
    pagination_class = AlwaysOnAgentPagination

    def get_queryset(self) -> QuerySet[AlwaysOnAgentTurn]:
        instance = get_object_or_404(instances_visible_to(self.request), pk=self.kwargs["instance_id"])
        last_reply = Message.objects.filter(turn=OuterRef("pk"), type=Message.MessageType.AI).order_by("-id")
        turns = AlwaysOnAgentTurn.objects.filter(event__instance=instance).annotate(
            reply=Case(
                When(status=AlwaysOnAgentTurn.Status.FINISHED, then=Subquery(last_reply.values("text")[:1])),
                default=None,
            )
        )
        event_ids = self.request.query_params.get("event_ids")
        if event_ids is not None:
            try:
                turns = turns.filter(event_id__in=[int(value) for value in event_ids.split(",") if value])
            except ValueError:
                raise ValidationError({"event_ids": ["Must be a comma-separated list of event ids."]}) from None
        event_type = self.request.query_params.get("event_type")
        if event_type is not None:
            turns = turns.filter(event__type=event_type)
        return turns.order_by("id")

    @swagger_auto_schema(
        operation_description="List the turns of an instance's events, oldest first, paginated. A turn carries the "
        "text of its last AI message as `reply` once it has finished; the full message trail is not included.",
        manual_parameters=[
            openapi.Parameter(
                "event_ids",
                openapi.IN_QUERY,
                description="Only turns of these events, as a comma-separated list of event ids",
                type=openapi.TYPE_STRING,
            ),
            openapi.Parameter(
                "event_type",
                openapi.IN_QUERY,
                description="Only turns of events of this type",
                type=openapi.TYPE_STRING,
            ),
            openapi.Parameter(
                "page_size", openapi.IN_QUERY, description="Page size, at most 200", type=openapi.TYPE_INTEGER
            ),
        ],
        responses={
            200: AlwaysOnAgentTurnSerializer(many=True),
            404: "Not Found — no such instance visible to the caller.",
        },
    )
    def get(self, request: Request, *args: Any, **kwargs: Any) -> Response:
        return super().get(request, *args, **kwargs)
