from drf_yasg.utils import swagger_auto_schema
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from account.serializers import AccountSerializer, AccountUpdateSerializer


class AccountView(APIView):
    permission_classes = [IsAuthenticated]

    @swagger_auto_schema(operation_description="Get the current user's account", responses={200: AccountSerializer})
    def get(self, request: Request) -> Response:
        serializer = AccountSerializer(request.user)
        return Response(serializer.data, status=200)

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
        return Response(AccountSerializer(request.user).data, status=200)
