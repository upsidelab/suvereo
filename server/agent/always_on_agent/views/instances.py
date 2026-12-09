from typing import Any

from django.db.models import QuerySet
from drf_yasg import openapi
from drf_yasg.utils import swagger_auto_schema
from rest_framework import status
from rest_framework.generics import ListAPIView, RetrieveAPIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from agent.always_on_agent.serializers import (
    AlwaysOnAgentInstanceDetailSerializer,
    AlwaysOnAgentInstanceSerializer,
    StartInstanceSerializer,
)
from agent.always_on_agent.services import (
    AlwaysOnAgentMismatchError,
    AlwaysOnAgentService,
    UnknownAlwaysOnAgentError,
)
from agent.always_on_agent.views.access import enforce_create_access, instances_visible_to
from agent.models import AlwaysOnAgentInstance


class AlwaysOnAgentInstancesView(ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = AlwaysOnAgentInstanceSerializer

    def get_queryset(self) -> QuerySet[AlwaysOnAgentInstance]:
        instances = instances_visible_to(self.request).select_related("conversation__user")
        filters = {
            "agent__dataset_id": self.request.query_params.get("data_set_id"),
            "agent_id": self.request.query_params.get("agent_id"),
            "status": self.request.query_params.get("status"),
        }
        return instances.filter(**{lookup: value for lookup, value in filters.items() if value})

    @swagger_auto_schema(
        operation_description="List the instances the caller can see, newest first: their own, and everyone's on a "
        "data set where they can view all.",
        manual_parameters=[
            openapi.Parameter(
                "data_set_id", openapi.IN_QUERY, description="Filter by data set ID", type=openapi.TYPE_INTEGER
            ),
            openapi.Parameter(
                "agent_id", openapi.IN_QUERY, description="Filter by agent ID", type=openapi.TYPE_INTEGER
            ),
            openapi.Parameter(
                "status",
                openapi.IN_QUERY,
                description="Filter by status",
                type=openapi.TYPE_STRING,
                enum=AlwaysOnAgentInstance.Status.values,
            ),
        ],
        responses={200: AlwaysOnAgentInstanceSerializer(many=True)},
    )
    def get(self, request: Request, *args: Any, **kwargs: Any) -> Response:
        return super().get(request, *args, **kwargs)


class StartAlwaysOnAgentInstanceView(APIView):
    permission_classes = [IsAuthenticated]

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
