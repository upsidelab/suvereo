from concurrent.futures import ThreadPoolExecutor
from types import SimpleNamespace

import pytest
from django.db import connection, transaction
from django.urls import reverse
from model_bakery import baker
from rest_framework import status
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.test import APIClient

from account.models import User
from account.serializers import (
    CreateUpdateServiceAccountSerializer,
    UserUpdatePasswordSerializer,
    UserUpdateSerializer,
)
from account.services import LastAdminError, LastAdminGuard

pytestmark = pytest.mark.django_db


def _update(client: APIClient, user: User, payload: dict, method: str = "patch") -> Response:
    return getattr(client, method)(reverse("user_details", kwargs={"id": user.id}), payload, format="json")


def _make_admin(**overrides: object) -> User:
    return baker.make(User, **{"is_service_account": False, "is_superuser": True, "is_active": True, **overrides})


class TestLastAdmin:
    def test_the_last_admin_cannot_remove_their_own_admin(self, admin_api_client, admin_user):
        response = _update(admin_api_client, admin_user, {"is_admin": False})

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert response.data == {"detail": LastAdminError.default_detail}
        admin_user.refresh_from_db()
        assert admin_user.is_superuser is True

    def test_the_last_admin_cannot_deactivate_themselves(self, admin_api_client, admin_user):
        response = _update(admin_api_client, admin_user, {"is_active": False})

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        admin_user.refresh_from_db()
        assert admin_user.is_active is True

    def test_put_is_guarded_too(self, admin_api_client, admin_user):
        payload = {"email": admin_user.email, "is_active": True, "is_admin": False}

        response = _update(admin_api_client, admin_user, payload, method="put")

        assert response.status_code == status.HTTP_400_BAD_REQUEST

    def test_the_last_admin_can_still_edit_the_rest_of_their_account(self, admin_api_client, admin_user):
        response = _update(admin_api_client, admin_user, {"email": "renamed@example.com"})

        assert response.status_code == status.HTTP_200_OK
        admin_user.refresh_from_db()
        assert admin_user.email == "renamed@example.com"

    def test_an_admin_can_step_down_while_another_active_admin_remains(self, admin_api_client, admin_user):
        _make_admin()

        response = _update(admin_api_client, admin_user, {"is_admin": False})

        assert response.status_code == status.HTTP_200_OK
        admin_user.refresh_from_db()
        assert admin_user.is_superuser is False

    def test_an_inactive_admin_does_not_count_as_remaining(self, admin_api_client, admin_user):
        _make_admin(is_active=False)

        response = _update(admin_api_client, admin_user, {"is_admin": False})

        assert response.status_code == status.HTTP_400_BAD_REQUEST

    def test_a_service_account_admin_does_not_count_as_remaining(self, admin_api_client, admin_user):
        _make_admin(is_service_account=True)

        response = _update(admin_api_client, admin_user, {"is_active": False})

        assert response.status_code == status.HTTP_400_BAD_REQUEST

    def test_an_inactive_admin_can_lose_admin(self, admin_api_client, admin_user):
        inactive_admin = _make_admin(is_active=False)

        response = _update(admin_api_client, inactive_admin, {"is_admin": False})

        assert response.status_code == status.HTTP_200_OK


class TestLastAdminGuard:
    def test_refuses_to_demote_the_only_active_admin(self):
        only_admin = _make_admin()

        with pytest.raises(LastAdminError):
            LastAdminGuard().ensure_an_admin_remains(only_admin, {"is_superuser": False})

    def test_service_accounts_are_not_checked(self):
        service_account = _make_admin(is_service_account=True)

        LastAdminGuard().ensure_an_admin_remains(service_account, {"is_superuser": False, "is_active": False})

    def test_returns_the_current_row_not_the_copy_the_caller_loaded(self):
        stale_copy = _make_admin()
        User.objects.filter(pk=stale_copy.pk).update(is_superuser=False)

        locked = LastAdminGuard().lock_for_change(stale_copy, {"is_active": False})

        assert locked.is_superuser is False


def _step_down(admin: User) -> None:
    try:
        _save(UserUpdateSerializer, admin, {"is_admin": False})
    finally:
        connection.close()


@pytest.mark.django_db(transaction=True)
def test_the_last_two_admins_cannot_step_down_at_the_same_time():
    first, second = _make_admin(), _make_admin()

    with ThreadPoolExecutor(max_workers=1) as executor:
        with transaction.atomic():
            _save(UserUpdateSerializer, first, {"is_admin": False})
            stepping_down = executor.submit(_step_down, second)
            with pytest.raises(TimeoutError):
                stepping_down.result(timeout=0.5)

        with pytest.raises(LastAdminError):
            stepping_down.result(timeout=5)


def _save(serializer_class: type, instance: User, data: dict, requested_by: User | None = None) -> None:
    context = {"request": SimpleNamespace(user=requested_by)} if requested_by else {}
    serializer = serializer_class(instance, data=data, partial=True, context=context)
    serializer.is_valid(raise_exception=True)
    serializer.save()


def _promoted_since_loaded(**fields: object) -> User:
    stale_copy = baker.make(User, is_superuser=False, **fields)
    User.objects.filter(pk=stale_copy.pk).update(is_superuser=True)
    return stale_copy


class TestUpdatesActOnTheCurrentRow:
    def test_a_user_edit_does_not_undo_a_promotion_made_since_it_was_loaded(self):
        stale_copy = _promoted_since_loaded(is_service_account=False)

        _save(UserUpdateSerializer, stale_copy, {"email": "renamed@example.com"})

        stale_copy.refresh_from_db()
        assert stale_copy.email == "renamed@example.com"
        assert stale_copy.is_superuser is True

    def test_a_password_change_does_not_undo_a_promotion_made_since_it_was_loaded(self):
        stale_copy = _promoted_since_loaded(is_service_account=False)

        _save(UserUpdatePasswordSerializer, stale_copy, {"password": "n3w-secret"})

        stale_copy.refresh_from_db()
        assert stale_copy.check_password("n3w-secret")
        assert stale_copy.is_superuser is True

    def test_a_service_account_edit_does_not_undo_a_promotion_made_since_it_was_loaded(self):
        stale_copy = _promoted_since_loaded(is_service_account=True)

        _save(CreateUpdateServiceAccountSerializer, stale_copy, {"is_active": False})

        stale_copy.refresh_from_db()
        assert stale_copy.is_active is False
        assert stale_copy.is_superuser is True

    @pytest.mark.parametrize(
        ("serializer_class", "data"),
        [(UserUpdateSerializer, {"is_active": False}), (UserUpdatePasswordSerializer, {"password": "hijacked"})],
    )
    def test_a_non_admin_cannot_change_someone_who_became_an_admin_since_it_was_loaded(
        self, user, serializer_class, data
    ):
        stale_copy = _promoted_since_loaded(is_service_account=False)

        with pytest.raises(PermissionDenied):
            _save(serializer_class, stale_copy, data, requested_by=user)

        stale_copy.refresh_from_db()
        assert stale_copy.is_active is True
        assert not stale_copy.check_password("hijacked")
