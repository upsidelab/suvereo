from drf_yasg.utils import swagger_auto_schema
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from account.models import User
from account.serializers import AccountSerializer, AccountUpdateSerializer, roles_held_prefetches


class AccountView(APIView):
    permission_classes = [IsAuthenticated]

    @swagger_auto_schema(operation_description="Get the current user's account", responses={200: AccountSerializer})
    def get(self, request: Request) -> Response:
        return Response(self._account(request), status=200)

    @swagger_auto_schema(
        operation_description="Change the current user's first and last name",
        request_body=AccountUpdateSerializer,
        responses={200: AccountSerializer},
    )
    def patch(self, request: Request) -> Response:
        if request.user.is_service_account:
            raise PermissionDenied("Service accounts have no first or last name.")
        serializer = AccountUpdateSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(self._account(request), status=200)

    def _account(self, request: Request) -> dict:
        # A fresh copy: a prefetch cached on request.user would outlive the request where the user object is reused.
        account = User.objects.prefetch_related(*roles_held_prefetches()).get(pk=request.user.pk)
        return AccountSerializer(account, context={"request": request}).data
