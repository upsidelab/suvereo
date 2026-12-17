from typing import Any

from django.db.models import QuerySet
from django.shortcuts import get_object_or_404
from drf_yasg import openapi
from drf_yasg.utils import swagger_auto_schema
from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.generics import ListAPIView, RetrieveAPIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from suvereo_common.always_on_agent import EventTypeNotAcceptedError, InvalidEventInputError

from agent.always_on_agent.pagination import AlwaysOnAgentPagination
from agent.always_on_agent.serializers import (
    AlwaysOnAgentEventSerializer,
    PostEventSerializer,
)
from agent.always_on_agent.services import (
    ORDERINGS,
    PRIORITIES,
    AlwaysOnAgentEventListingService,
    AlwaysOnAgentService,
    EventFilters,
    InstanceNotRunningError,
    InvalidEventFiltersError,
    UnknownAlwaysOnAgentError,
)
from agent.always_on_agent.views.access import can_push_events, instances_visible_to
from agent.models import AlwaysOnAgentEvent


class AlwaysOnAgentEventsView(ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = AlwaysOnAgentEventSerializer
    pagination_class = AlwaysOnAgentPagination

    def get_queryset(self) -> QuerySet[AlwaysOnAgentEvent]:
        instance = get_object_or_404(instances_visible_to(self.request), pk=self.kwargs["instance_id"])
        try:
            return AlwaysOnAgentEventListingService().list(
                instance, EventFilters.from_query_params(self.request.query_params)
            )
        except InvalidEventFiltersError as error:
            raise ValidationError(error.errors) from error

    @swagger_auto_schema(
        operation_description="List the events of an instance, newest first, paginated. With status=pending they "
        "come in the order they will be taken: by priority, then oldest first.",
        manual_parameters=[
            openapi.Parameter(
                "status",
                openapi.IN_QUERY,
                description="Only events with this status, or a comma-separated list of them: pending (the queue), "
                "in_progress, finished or failed",
                type=openapi.TYPE_STRING,
                enum=AlwaysOnAgentEvent.Status.values,
            ),
            openapi.Parameter(
                "type",
                openapi.IN_QUERY,
                description="Only events of this type, or a comma-separated list of types",
                type=openapi.TYPE_STRING,
            ),
            openapi.Parameter(
                "page_size", openapi.IN_QUERY, description="Page size, at most 200", type=openapi.TYPE_INTEGER
            ),
            openapi.Parameter(
                "ordering",
                openapi.IN_QUERY,
                description="Order by id or finished_at, descending with a leading minus. Replaces the default order",
                type=openapi.TYPE_STRING,
                enum=list(ORDERINGS),
            ),
            openapi.Parameter(
                "event_count_between_previous_of_type",
                openapi.IN_QUERY,
                description="With true, each event carries event_count_between_previous_of_type: how many events of "
                "other types lie between the previous event of its type (or types) and itself, in the requested "
                "ordering: id (all events) or finished_at (finished and failed ones). Requires type, and for "
                "finished_at also a status of finished, failed or both.",
                type=openapi.TYPE_BOOLEAN,
            ),
            openapi.Parameter(
                "priority",
                openapi.IN_QUERY,
                description="Only events with this priority",
                type=openapi.TYPE_STRING,
                enum=list(PRIORITIES),
            ),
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
        "Only an owner of the instance can, and only while they hold the push events permission on its data set.",
        request_body=PostEventSerializer,
        responses={
            202: AlwaysOnAgentEventSerializer(),
            400: "Bad Request — invalid event or input, or the agent does not accept its type.",
            403: "Forbidden — caller can see the instance but is not one of its owners, "
            "or lacks the push events permission on the instance's data set.",
            404: "Not Found — no such instance visible to the caller.",
            409: "Conflict — the instance is terminated, or its always-on definition is no longer registered.",
        },
    )
    def post(self, request: Request, instance_id: int) -> Response:
        instance = get_object_or_404(instances_visible_to(request), pk=instance_id)
        if not can_push_events(request.user, instance):
            self.permission_denied(request)
        serializer = PostEventSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        try:
            event = AlwaysOnAgentService().post_event(
                instance, data["type"], data["input"], data.get("priority"), request.user
            )
        except EventTypeNotAcceptedError as error:
            return Response(
                {"type": [f"The agent does not accept '{error}' events."]}, status=status.HTTP_400_BAD_REQUEST
            )
        except InvalidEventInputError as error:
            return Response({"input": error.errors}, status=status.HTTP_400_BAD_REQUEST)
        except InstanceNotRunningError:
            return Response({"detail": "The instance is terminated."}, status=status.HTTP_409_CONFLICT)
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
