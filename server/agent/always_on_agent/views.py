from typing import Any

from django.db.models import Q, QuerySet
from django.shortcuts import get_object_or_404
from drf_yasg import openapi
from drf_yasg.utils import swagger_auto_schema
from rest_framework import status
from rest_framework.generics import ListAPIView, RetrieveAPIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView
from suvereo_common.always_on_agent import EventTypeNotAcceptedError, InvalidEventInputError

from account.authorization import PERMISSIONS, datasets_with_permission, enforce_dataset_scoped_permission
from agent.always_on_agent.serializers import (
    AlwaysOnAgentDefinitionSerializer,
    AlwaysOnAgentEventSerializer,
    AlwaysOnAgentInstanceDetailSerializer,
    AlwaysOnAgentInstanceSerializer,
    PostEventSerializer,
    StartInstanceSerializer,
)
from agent.always_on_agent.services import (
    AlwaysOnAgentMismatchError,
    AlwaysOnAgentService,
    InstanceNotRunningError,
    UnknownAlwaysOnAgentError,
)
from agent.models import Agent, AlwaysOnAgentEvent, AlwaysOnAgentInstance


def enforce_create_access(view: APIView, agent_id: int) -> Agent:
    agent = get_object_or_404(Agent, pk=agent_id)
    enforce_dataset_scoped_permission(
        view, PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.CREATE, agent.dataset, obscured_model=Agent
    )
    return agent


def instances_visible_to(request: Request) -> QuerySet[AlwaysOnAgentInstance]:
    view_all_datasets = datasets_with_permission(request.user, PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.VIEW_ALL)
    return AlwaysOnAgentInstance.objects.select_related("agent", "conversation").filter(
        Q(conversation__user=request.user) | Q(agent__dataset__in=view_all_datasets)
    )


class AlwaysOnAgentDefinitionsView(APIView):
    permission_classes = [IsAuthenticated]

    @swagger_auto_schema(
        operation_description="List the always-on definitions of the agent, with the event types each accepts and "
        "their input JSON schemas.",
        responses={
            200: AlwaysOnAgentDefinitionSerializer(many=True),
            403: "Forbidden — caller can see the agent's data set but cannot create instances on it.",
            404: "Not Found — agent does not exist, or the caller has no access to its data set.",
        },
    )
    def get(self, request: Request, agent_id: int) -> Response:
        agent = enforce_create_access(self, agent_id)
        return Response(
            AlwaysOnAgentDefinitionSerializer(AlwaysOnAgentService().get_definitions(agent), many=True).data
        )


class AlwaysOnAgentInstancesView(ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = AlwaysOnAgentInstanceSerializer

    def get_queryset(self) -> QuerySet[AlwaysOnAgentInstance]:
        return instances_visible_to(self.request).filter(agent_id=self.kwargs["agent_id"])

    @swagger_auto_schema(
        operation_description="List the instances of the agent the caller can see, newest first: their own, and "
        "everyone's on a data set where they can view all.",
        responses={200: AlwaysOnAgentInstanceSerializer(many=True)},
    )
    def get(self, request: Request, *args: Any, **kwargs: Any) -> Response:
        return super().get(request, *args, **kwargs)

    @swagger_auto_schema(
        operation_description="Start an instance of an always-on agent, owned by the caller.",
        request_body=StartInstanceSerializer,
        responses={
            201: AlwaysOnAgentInstanceSerializer(),
            400: "Bad Request — unknown always-on key, or one that belongs to another agent.",
            403: "Forbidden — caller can see the agent's data set but cannot create instances on it.",
            404: "Not Found — agent does not exist, or the caller has no access to its data set.",
        },
    )
    def post(self, request: Request, agent_id: int) -> Response:
        agent = enforce_create_access(self, agent_id)
        serializer = StartInstanceSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            instance = AlwaysOnAgentService().start_instance(
                agent, request.user, serializer.validated_data["always_on_agent_key"]
            )
        except UnknownAlwaysOnAgentError:
            return Response({"always_on_agent_key": ["No such always-on agent."]}, status=status.HTTP_400_BAD_REQUEST)
        except AlwaysOnAgentMismatchError:
            return Response(
                {"always_on_agent_key": ["This always-on agent does not belong to the agent."]},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(AlwaysOnAgentInstanceSerializer(instance).data, status=status.HTTP_201_CREATED)


class AlwaysOnAgentInstanceDetailView(RetrieveAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = AlwaysOnAgentInstanceDetailSerializer
    lookup_url_kwarg = "instance_id"

    def get_queryset(self) -> QuerySet[AlwaysOnAgentInstance]:
        return instances_visible_to(self.request)

    @swagger_auto_schema(
        operation_description="Fetch an instance the caller can see, with the event types it accepts and their "
        "input schemas.",
        responses={
            200: AlwaysOnAgentInstanceDetailSerializer(),
            404: "Not Found — no such instance visible to the caller.",
        },
    )
    def get(self, request: Request, *args: Any, **kwargs: Any) -> Response:
        return super().get(request, *args, **kwargs)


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
        "Only the instance's owner can.",
        request_body=PostEventSerializer,
        responses={
            202: AlwaysOnAgentEventSerializer(),
            400: "Bad Request — invalid event or input, or the agent does not accept its type.",
            404: "Not Found — no such instance owned by the caller.",
            409: "Conflict — the instance is stopped.",
        },
    )
    def post(self, request: Request, instance_id: int) -> Response:
        instance = get_object_or_404(
            AlwaysOnAgentInstance.objects.select_related("agent", "conversation"),
            pk=instance_id,
            conversation__user=request.user,
        )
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
