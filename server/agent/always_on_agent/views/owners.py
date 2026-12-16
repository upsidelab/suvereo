from django.db import IntegrityError
from django.shortcuts import get_object_or_404
from drf_yasg.utils import no_body, swagger_auto_schema
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from account.authorization import PERMISSIONS, has_dataset_perm
from account.models import User
from agent.always_on_agent.serializers import (
    AddOwnerSerializer,
    AlwaysOnAgentInstanceOwnerSerializer,
)
from agent.always_on_agent.views.access import enforce_manage_access, instances_visible_to, is_owner
from agent.models import AlwaysOnAgentInstance, AlwaysOnAgentInstanceOwner

FORBIDDEN = (
    "Forbidden — caller can see the instance but is neither an owner holding the manage permission, nor allowed to "
    "manage every instance."
)
NOT_FOUND = "Not Found — no such instance visible to the caller."


class OwnersView(APIView):
    permission_classes = [IsAuthenticated]

    @swagger_auto_schema(
        operation_description="List the owners of the instance. Visible to its owners and to those who can view every "
        "instance on its data set.",
        responses={
            200: AlwaysOnAgentInstanceOwnerSerializer(many=True),
            403: "Forbidden — caller can see the instance but is not an owner and cannot view every instance.",
            404: NOT_FOUND,
        },
    )
    def get(self, request: Request, instance_id: int) -> Response:
        instance = get_object_or_404(instances_visible_to(request), pk=instance_id)
        view_all = PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.VIEW_ALL
        if not is_owner(request.user, instance) and not has_dataset_perm(
            request.user, view_all, instance.agent.dataset
        ):
            self.permission_denied(request)
        accesses = instance.owners.select_related("user")
        return Response(AlwaysOnAgentInstanceOwnerSerializer(accesses, many=True).data)

    @swagger_auto_schema(
        operation_description="Make a user or service account an owner of the instance. Requires being an owner with "
        "the manage permission, or the permission to manage every instance, and seeing the account added: the view "
        "users permission for a user, the view service accounts one for a service account. The new owner can push "
        "events once they hold the push events permission on the instance's data set.",
        request_body=AddOwnerSerializer,
        responses={
            201: AlwaysOnAgentInstanceOwnerSerializer(),
            400: "Bad Request — no such active user the caller may see (users need the view users permission, service "
            "accounts the view service accounts one), or already an owner.",
            403: FORBIDDEN,
            404: NOT_FOUND,
            409: "Conflict — the instance is terminated.",
        },
    )
    def post(self, request: Request, instance_id: int) -> Response:
        instance = get_object_or_404(instances_visible_to(request), pk=instance_id)
        enforce_manage_access(self, instance)
        serializer = AddOwnerSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if instance.status == AlwaysOnAgentInstance.Status.TERMINATED:
            return Response({"detail": "The instance is terminated."}, status=status.HTTP_409_CONFLICT)
        new_owner = self._visible_account(request, serializer.validated_data["user"])
        if (error := self._new_owner_error(instance, new_owner)) is not None:
            return Response({"user": [error]}, status=status.HTTP_400_BAD_REQUEST)
        try:
            access = AlwaysOnAgentInstanceOwner.objects.create(instance=instance, user=new_owner, added_by=request.user)
        except IntegrityError:
            return Response({"user": ["Already an owner."]}, status=status.HTTP_400_BAD_REQUEST)
        return Response(AlwaysOnAgentInstanceOwnerSerializer(access).data, status=status.HTTP_201_CREATED)

    @staticmethod
    def _visible_account(request: Request, user_id: int) -> User | None:
        account = User.objects.filter(pk=user_id, is_active=True, is_internal=False).first()
        if account is None:
            return None
        required = PERMISSIONS.SERVICE_ACCOUNT.VIEW if account.is_service_account else PERMISSIONS.USER.VIEW
        return account if request.user.has_perm(required) else None

    @staticmethod
    def _new_owner_error(instance: AlwaysOnAgentInstance, new_owner: User | None) -> str | None:
        if new_owner is None:
            return "No such active user."
        if instance.owners.filter(user=new_owner).exists():
            return "Already an owner."
        return None


class OwnerDetailView(APIView):
    permission_classes = [IsAuthenticated]

    @swagger_auto_schema(
        operation_description="Remove an owner from the instance. Requires being an owner with the manage permission, "
        "or the permission to manage every instance.",
        request_body=no_body,
        responses={
            204: "Owner removed.",
            403: FORBIDDEN,
            404: "Not Found — no such instance visible to the caller, or the user is not an owner of it.",
        },
    )
    def delete(self, request: Request, instance_id: int, user_id: int) -> Response:
        instance = get_object_or_404(instances_visible_to(request), pk=instance_id)
        enforce_manage_access(self, instance)
        get_object_or_404(instance.owners, user_id=user_id).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
