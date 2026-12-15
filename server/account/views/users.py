from typing import Any

from django.db.models import QuerySet
from django.utils.decorators import method_decorator
from drf_yasg import openapi
from drf_yasg.utils import swagger_auto_schema
from rest_framework.generics import ListCreateAPIView, RetrieveUpdateAPIView, UpdateAPIView
from rest_framework.permissions import SAFE_METHODS, IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.serializers import BaseSerializer

from account.authorization import PERMISSIONS, global_permission_required
from account.models import User
from account.serializers import (
    UserDetailSerializer,
    UserSerializer,
    UserUpdatePasswordSerializer,
    UserUpdateSerializer,
    roles_held_prefetches,
)


class UserListView(ListCreateAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = UserSerializer

    @swagger_auto_schema(operation_description="List all users", manual_parameters=[])
    @global_permission_required(PERMISSIONS.USER.VIEW)
    def get(self, request: Request, *args: Any, **kwargs: Any) -> Response:
        return super().get(request, *args, **kwargs)

    def get_queryset(self) -> QuerySet[User]:
        return User.objects.filter(is_service_account=False).order_by("email")

    @swagger_auto_schema(operation_description="Create a new user", request_body=UserSerializer)
    @global_permission_required(PERMISSIONS.USER.ADD)
    def post(self, request: Request, *args: Any, **kwargs: Any) -> Response:
        return super().post(request, *args, **kwargs)


USER_ID_PARAMETER = openapi.Parameter("id", openapi.IN_PATH, description="ID of the user", type=openapi.TYPE_INTEGER)

UPDATE_SCHEMA = swagger_auto_schema(
    operation_description="Update a user",
    request_body=UserUpdateSerializer,
    responses={200: UserUpdateSerializer},
    manual_parameters=[USER_ID_PARAMETER],
)


@method_decorator(name="put", decorator=UPDATE_SCHEMA)
@method_decorator(name="patch", decorator=UPDATE_SCHEMA)
class UserView(RetrieveUpdateAPIView):
    permission_classes = [IsAuthenticated]
    lookup_url_kwarg = "id"

    def get_queryset(self) -> QuerySet[User]:
        people = User.objects.filter(is_service_account=False)
        if self.request.method in SAFE_METHODS:
            return people.prefetch_related(*roles_held_prefetches())
        return people

    def get_serializer_class(self) -> type[BaseSerializer]:
        return UserDetailSerializer if self.request.method in SAFE_METHODS else UserUpdateSerializer

    @swagger_auto_schema(
        operation_description="Retrieve a user, with the roles and groups they hold",
        responses={200: UserDetailSerializer},
        manual_parameters=[USER_ID_PARAMETER],
    )
    @global_permission_required(PERMISSIONS.USER.VIEW)
    def get(self, request: Request, *args: Any, **kwargs: Any) -> Response:
        return super().get(request, *args, **kwargs)

    @global_permission_required(PERMISSIONS.USER.CHANGE)
    def update(self, request: Request, *args: Any, **kwargs: Any) -> Response:
        return super().update(request, *args, **kwargs)


PASSWORD_SCHEMA = swagger_auto_schema(
    operation_description="Update a user's password",
    request_body=UserUpdatePasswordSerializer,
    responses={200: UserUpdatePasswordSerializer},
    manual_parameters=[USER_ID_PARAMETER],
)


@method_decorator(name="put", decorator=PASSWORD_SCHEMA)
@method_decorator(name="patch", decorator=PASSWORD_SCHEMA)
class UserPasswordView(UpdateAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = UserUpdatePasswordSerializer
    queryset = User.objects.filter(is_service_account=False)
    lookup_url_kwarg = "id"

    @global_permission_required(PERMISSIONS.USER.CHANGE)
    def update(self, request: Request, *args: Any, **kwargs: Any) -> Response:
        return super().update(request, *args, **kwargs)
