from abc import ABC, abstractmethod

from django.shortcuts import get_object_or_404
from drf_yasg.utils import no_body, swagger_auto_schema
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from account.authorization import PERMISSIONS, enforce_dataset_scoped_permission
from agent.always_on_agent.serializers import AlwaysOnAgentInstanceSerializer
from agent.always_on_agent.services import AlwaysOnAgentService
from agent.always_on_agent.views.access import instances_visible_to
from agent.models import AlwaysOnAgentInstance, InvalidStatusTransitionError

CONTROL_RESPONSES = {
    200: AlwaysOnAgentInstanceSerializer(),
    403: "Forbidden — caller can see the instance but is neither its owner nor allowed to manage every instance.",
    404: "Not Found — no such instance visible to the caller.",
    409: "Conflict — the instance's status does not allow this.",
}


class InstanceControlView(APIView, ABC):
    permission_classes = [IsAuthenticated]

    @abstractmethod
    def perform(self, instance: AlwaysOnAgentInstance) -> None: ...

    def get_object(self) -> AlwaysOnAgentInstance:
        instance = get_object_or_404(instances_visible_to(self.request), pk=self.kwargs["instance_id"])
        if instance.owner != self.request.user:
            enforce_dataset_scoped_permission(
                self,
                PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.MANAGE_ALL,
                instance.agent.dataset,
                obscured_model=AlwaysOnAgentInstance,
            )
        return instance

    def post(self, request: Request, instance_id: int) -> Response:
        instance = self.get_object()
        try:
            self.perform(instance)
        except InvalidStatusTransitionError as error:
            return Response({"detail": f"The instance is {error}."}, status=status.HTTP_409_CONFLICT)
        return Response(AlwaysOnAgentInstanceSerializer(instance).data)


class PauseInstanceView(InstanceControlView):
    def perform(self, instance: AlwaysOnAgentInstance) -> None:
        instance.pause()

    @swagger_auto_schema(
        operation_description="Pause a running instance. Events still queue but the instance is not woken; a "
        "running turn finishes first.",
        request_body=no_body,
        responses=CONTROL_RESPONSES,
    )
    def post(self, request: Request, instance_id: int) -> Response:
        return super().post(request, instance_id)


class ResumeInstanceView(InstanceControlView):
    def perform(self, instance: AlwaysOnAgentInstance) -> None:
        AlwaysOnAgentService().resume(instance)

    @swagger_auto_schema(
        operation_description="Resume a paused instance. The events queued meanwhile are processed.",
        request_body=no_body,
        responses=CONTROL_RESPONSES,
    )
    def post(self, request: Request, instance_id: int) -> Response:
        return super().post(request, instance_id)


class StopInstanceView(InstanceControlView):
    def perform(self, instance: AlwaysOnAgentInstance) -> None:
        instance.stop()

    @swagger_auto_schema(
        operation_description="Stop an instance for good: it rejects new events and processes no more. Its events "
        "and history stay readable. A stopped instance cannot be restarted; start a new one instead.",
        request_body=no_body,
        responses=CONTROL_RESPONSES,
    )
    def post(self, request: Request, instance_id: int) -> Response:
        return super().post(request, instance_id)
