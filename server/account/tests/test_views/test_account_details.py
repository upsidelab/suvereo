import pytest
from django.urls import reverse
from model_bakery import baker
from rest_framework import status
from rest_framework.test import APIClient

from account.authorization import PERMISSIONS
from account.models import User
from account.tests.helpers import client_for, grant, join_global_role, join_group, make_global_role, make_group

pytestmark = pytest.mark.django_db


@pytest.fixture
def person():
    return baker.make(User, email="ada@example.com", is_service_account=False, is_superuser=False)


@pytest.fixture
def service_account():
    return baker.make(User, email="bot@suvereo.internal", is_service_account=True, is_superuser=False)


@pytest.fixture
def internal_service_account():
    return User.objects.create_service_account("internal@example.com", is_internal=True)


def _user_url(account):
    return reverse("user_details", args=[account.id])


def _service_account_url(account):
    return reverse("service_account_details", args=[account.id])


def _detail_of(account, by, *codenames):
    grant(by, *codenames)
    url = _service_account_url(account) if account.is_service_account else _user_url(account)
    return client_for(by).get(url)


class TestUserDetail:
    def test_returns_401_when_unauthenticated(self, person):
        assert APIClient().get(_user_url(person)).status_code == status.HTTP_401_UNAUTHORIZED

    def test_is_refused_without_view_user(self, user, person):
        response = _detail_of(person, user, PERMISSIONS.USER.CHANGE)

        assert response.status_code == status.HTTP_403_FORBIDDEN

    def test_view_user_holder_reads_the_person(self, user, person):
        response = _detail_of(person, user, PERMISSIONS.USER.VIEW)

        assert response.status_code == status.HTTP_200_OK
        assert response.data["id"] == person.id
        assert response.data["email"] == "ada@example.com"
        assert response.data["is_admin"] is False
        assert response.data["is_active"] is True

    def test_a_service_account_is_not_found_here(self, user, service_account):
        response = client_for(grant(user, PERMISSIONS.USER.VIEW)).get(_user_url(service_account))

        assert response.status_code == status.HTTP_404_NOT_FOUND

    def test_carries_the_roles_the_person_holds(self, user, person):
        join_global_role(person, make_global_role("Reporting"))

        response = _detail_of(person, user, PERMISSIONS.USER.VIEW, PERMISSIONS.GLOBAL_ROLE.VIEW)

        assert [entry["name"] for entry in response.data["roles"]] == ["Reporting"]

    def test_roles_are_null_for_a_caller_who_can_read_no_kind_of_role(self, user, person):
        join_global_role(person, make_global_role("Reporting"))

        response = _detail_of(person, user, PERMISSIONS.USER.VIEW)

        assert response.data["roles"] is None

    def test_a_head_request_answers_like_a_get(self, user, person):
        grant(user, PERMISSIONS.USER.VIEW)

        response = client_for(user).head(_user_url(person))

        assert response.status_code == status.HTTP_200_OK
        assert "roles" in response.data

    def test_update_still_needs_change_user_and_answers_without_roles(self, user, person):
        grant(user, PERMISSIONS.USER.VIEW)
        client = client_for(user)

        assert client.patch(_user_url(person), {"is_active": False}).status_code == status.HTTP_403_FORBIDDEN

        grant(user, PERMISSIONS.USER.CHANGE)
        response = client.patch(_user_url(person), {"is_active": False})

        assert response.status_code == status.HTTP_200_OK
        assert "roles" not in response.data


class TestServiceAccountDetail:
    def test_returns_401_when_unauthenticated(self, service_account):
        response = APIClient().get(_service_account_url(service_account))

        assert response.status_code == status.HTTP_401_UNAUTHORIZED

    def test_is_refused_without_view_serviceaccount(self, user, service_account):
        response = _detail_of(service_account, user, PERMISSIONS.USER.VIEW)

        assert response.status_code == status.HTTP_403_FORBIDDEN

    def test_view_serviceaccount_holder_reads_the_account(self, user, service_account):
        response = _detail_of(service_account, user, PERMISSIONS.SERVICE_ACCOUNT.VIEW)

        assert response.status_code == status.HTTP_200_OK
        assert response.data["id"] == service_account.id
        assert response.data["email"] == "bot@suvereo.internal"

    def test_a_person_is_not_found_here(self, user, person):
        response = client_for(grant(user, PERMISSIONS.SERVICE_ACCOUNT.VIEW)).get(_service_account_url(person))

        assert response.status_code == status.HTTP_404_NOT_FOUND

    def test_an_internal_service_account_is_not_found(self, admin_api_client, internal_service_account):
        response = admin_api_client.get(_service_account_url(internal_service_account))

        assert response.status_code == status.HTTP_404_NOT_FOUND


@pytest.mark.parametrize(
    ("account_fixture", "view_codename"),
    [("person", PERMISSIONS.USER.VIEW), ("service_account", PERMISSIONS.SERVICE_ACCOUNT.VIEW)],
)
class TestGroupsHeld:
    @pytest.fixture
    def account(self, request, account_fixture):
        return request.getfixturevalue(account_fixture)

    def test_lists_the_groups_by_name(self, user, account, view_codename):
        zebra, alder = make_group("zebra team"), make_group("Alder team")
        join_group(account, zebra)
        join_group(account, alder)

        response = _detail_of(account, user, view_codename, PERMISSIONS.GROUP.VIEW)

        assert response.data["groups"] == [
            {"id": alder.id, "name": "Alder team"},
            {"id": zebra.id, "name": "zebra team"},
        ]

    def test_no_groups_is_an_empty_list(self, user, account, view_codename):
        response = _detail_of(account, user, view_codename, PERMISSIONS.GROUP.VIEW)

        assert response.data["groups"] == []

    def test_groups_are_null_for_a_caller_who_cannot_read_groups(self, user, account, view_codename):
        join_group(account, make_group("Bots"))

        response = _detail_of(account, user, view_codename)

        assert response.data["groups"] is None
