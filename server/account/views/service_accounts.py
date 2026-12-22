from typing import Any

from django.db import transaction
from django.shortcuts import get_object_or_404
from drf_yasg import openapi
from drf_yasg.utils import swagger_auto_schema
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.exceptions import PermissionDenied
from rest_framework.generics import ListAPIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from account.authorization import PERMISSIONS, any_global_permission_required, global_permission_required
from account.models import User
from account.serializers import (
    AvailabilityResponseSerializer,
    CreateUpdateServiceAccountSerializer,
    ServiceAccountDetailSerializer,
    ServiceAccountSerializer,
    TokenResponseSerializer,
    roles_held_prefetches,
)
from account.services import ServiceAccountNameService

SERVICE_ACCOUNT_ID_PARAMETER = openapi.Parameter(
    "id", openapi.IN_PATH, description="ID of the service account", type=openapi.TYPE_INTEGER
)


class CheckServiceNameView(APIView):
    permission_classes = [IsAuthenticated]

    @swagger_auto_schema(
        operation_description="Check if a service account name is available",
        request_body=openapi.Schema(
            type=openapi.TYPE_OBJECT,
            properties={"name": openapi.Schema(type=openapi.TYPE_STRING, description="Service account name")},
        ),
        responses={200: AvailabilityResponseSerializer},
    )
    @any_global_permission_required(PERMISSIONS.SERVICE_ACCOUNT.ADD, PERMISSIONS.SERVICE_ACCOUNT.CHANGE)
    def post(self, request: Request) -> Response:
        name = request.data.get("name")
        service = ServiceAccountNameService()
        is_available = service.is_service_account_name_available(name)
        serializer = AvailabilityResponseSerializer({"is_available": is_available})
        return Response(serializer.data, status=status.HTTP_200_OK)


class ResetTokenView(APIView):
    permission_classes = [IsAuthenticated]

    @swagger_auto_schema(
        operation_description="Revoke and regenerate a token for a service account",
        manual_parameters=[SERVICE_ACCOUNT_ID_PARAMETER],
        responses={200: TokenResponseSerializer},
    )
    @global_permission_required(PERMISSIONS.SERVICE_ACCOUNT.CHANGE)
    def post(self, request: Request, id: int) -> Response:
        with transaction.atomic():
            # Locked, so an admin promotion that commits first is seen and one that comes later waits.
            service_account = get_object_or_404(
                User.objects.select_for_update(no_key=True), id=id, is_service_account=True
            )
            if service_account.is_superuser and not request.user.is_superuser:
                # Handing back a fresh token for an admin account is handing over admin.
                raise PermissionDenied("Only an admin can modify an admin service account.")

            Token.objects.filter(user=service_account).delete()
            token, created = Token.objects.get_or_create(user=service_account)
        serializer = TokenResponseSerializer({"token": token.key})
        return Response(serializer.data, status=status.HTTP_200_OK)


class ServiceAccountListView(ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = ServiceAccountSerializer
    queryset = (
        User.objects.filter(is_service_account=True)
        .prefetch_related(*roles_held_prefetches())
        .order_by("-date_joined", "-id")
    )

    @swagger_auto_schema(
        operation_description="Get list of service accounts",
    )
    @global_permission_required(PERMISSIONS.SERVICE_ACCOUNT.VIEW)
    def get(self, request: Request, *args: Any, **kwargs: Any) -> Response:
        return super().get(request, *args, **kwargs)

    @swagger_auto_schema(
        operation_description="Create a new service account", request_body=CreateUpdateServiceAccountSerializer
    )
    @global_permission_required(PERMISSIONS.SERVICE_ACCOUNT.ADD)
    def post(self, request: Request) -> Response:
        serializer = CreateUpdateServiceAccountSerializer(data=request.data, context={"request": request})
        if serializer.is_valid():
            user = serializer.save()
            token, created = Token.objects.get_or_create(user=user)
            return Response({**serializer.data, "token": token.key}, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class ServiceAccountView(APIView):
    permission_classes = [IsAuthenticated]

    @swagger_auto_schema(
        operation_description="Retrieve a service account, with the roles and groups it holds",
        responses={200: ServiceAccountDetailSerializer},
        manual_parameters=[SERVICE_ACCOUNT_ID_PARAMETER],
    )
    @global_permission_required(PERMISSIONS.SERVICE_ACCOUNT.VIEW)
    def get(self, request: Request, id: int) -> Response:
        service_accounts = User.objects.filter(is_service_account=True).prefetch_related(*roles_held_prefetches())
        service_account = get_object_or_404(service_accounts, id=id)
        serializer = ServiceAccountDetailSerializer(service_account, context={"request": request})
        return Response(serializer.data, status=status.HTTP_200_OK)

    @swagger_auto_schema(
        operation_description="Update a service account",
        request_body=CreateUpdateServiceAccountSerializer,
        manual_parameters=[SERVICE_ACCOUNT_ID_PARAMETER],
    )
    @global_permission_required(PERMISSIONS.SERVICE_ACCOUNT.CHANGE)
    def patch(self, request: Request, id: int) -> Response:
        service_account = get_object_or_404(User, id=id, is_service_account=True)
        serializer = CreateUpdateServiceAccountSerializer(
            service_account, data=request.data, partial=True, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data, status=status.HTTP_200_OK)
