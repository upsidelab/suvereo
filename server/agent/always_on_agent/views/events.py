from typing import Any

from django.db.models import QuerySet
from django.shortcuts import get_object_or_404
from drf_yasg import openapi
from drf_yasg.utils import swagger_auto_schema
from rest_framework import status
from rest_framework.generics import ListAPIView, RetrieveAPIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from suvereo_common.always_on_agent import EventTypeNotAcceptedError, InvalidEventInputError

from account.authorization import PERMISSIONS, has_dataset_perm
from agent.always_on_agent.serializers import (
    AlwaysOnAgentEventSerializer,
    PostEventSerializer,
)
from agent.always_on_agent.services import (
    AlwaysOnAgentService,
    InstanceNotRunningError,
    UnknownAlwaysOnAgentError,
)
from agent.always_on_agent.views.access import instances_visible_to
from agent.models import AlwaysOnAgentEvent, AlwaysOnAgentInstance


class AlwaysOnAgentEventsView(ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = AlwaysOnAgentEventSerializer

    def get_queryset(self) -> QuerySet[AlwaysOnAgentEvent]:
        instance = get_object_or_404(instances_visible_to(self.request), pk=self.kwargs["instance_id"])
        events = instance.events.all()
        status_filter = self.request.query_params.get("status")
        if status_filter is None:
            return events.order_by("-id")
        events = events.filter(status=status_filter)
        if status_filter == AlwaysOnAgentEvent.Status.PENDING:
            return events.order_by("-priority", "id")
        return events.order_by("-id")

    @swagger_auto_schema(
        operation_description="List the events of an instance, newest first, paginated. With status=pending they "
        "come in the order they will be taken: by priority, then oldest first.",
        manual_parameters=[
            openapi.Parameter(
                "status",
                openapi.IN_QUERY,
                description="Only events with this status: pending (the queue), in_progress, finished or failed",
                type=openapi.TYPE_STRING,
                enum=AlwaysOnAgentEvent.Status.values,
            )
        ],
        responses={
            200: AlwaysOnAgentEventSerializer(many=True),
            404: "Not Found — no such instance visible to the caller.",
        },
    )
    def get(self, request: Request, *args: Any, **kwargs: Any) -> Response:
        return super().get(request, *args, **kwargs)

    @swagger_auto_schema(
        operation_description="Push an event to the inbox of an instance, validated against the schema of its type. "
        "Only the instance's owner can, and only while they hold the push events permission on its data set.",
        request_body=PostEventSerializer,
        responses={
            202: AlwaysOnAgentEventSerializer(),
            400: "Bad Request — invalid event or input, or the agent does not accept its type.",
            403: "Forbidden — the owner lacks the push events permission on the instance's data set.",
            404: "Not Found — no such instance owned by the caller.",
            409: "Conflict — the instance is stopped, or its always-on definition is no longer registered.",
        },
    )
    def post(self, request: Request, instance_id: int) -> Response:
        instance = get_object_or_404(
            AlwaysOnAgentInstance.objects.select_related("agent", "conversation"),
            pk=instance_id,
            conversation__user=request.user,
        )
        if not has_dataset_perm(request.user, PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.PUSH_EVENTS, instance.agent.dataset):
            self.permission_denied(request)
        serializer = PostEventSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        try:
            event = AlwaysOnAgentService().post_event(instance, data["type"], data["input"], data.get("priority"))
        except EventTypeNotAcceptedError as error:
            return Response(
                {"type": [f"The agent does not accept '{error}' events."]}, status=status.HTTP_400_BAD_REQUEST
            )
        except InvalidEventInputError as error:
            return Response({"input": error.errors}, status=status.HTTP_400_BAD_REQUEST)
        except InstanceNotRunningError:
            return Response({"detail": "The instance is stopped."}, status=status.HTTP_409_CONFLICT)
        except UnknownAlwaysOnAgentError:
            return Response(
                {"detail": "The instance's always-on definition is no longer registered."},
                status=status.HTTP_409_CONFLICT,
            )
        return Response(AlwaysOnAgentEventSerializer(event).data, status=status.HTTP_202_ACCEPTED)


class AlwaysOnAgentEventDetailView(RetrieveAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = AlwaysOnAgentEventSerializer
    lookup_url_kwarg = "event_id"

    def get_queryset(self) -> QuerySet[AlwaysOnAgentEvent]:
        instance = get_object_or_404(instances_visible_to(self.request), pk=self.kwargs["instance_id"])
        return instance.events.all()

    @swagger_auto_schema(
        operation_description="Fetch one event of an instance.",
        responses={
            200: AlwaysOnAgentEventSerializer(),
            404: "Not Found — no such event, or its instance is not visible to the caller.",
        },
    )
    def get(self, request: Request, *args: Any, **kwargs: Any) -> Response:
        return super().get(request, *args, **kwargs)
