import pytest
from django.urls import reverse
from model_bakery import baker
from rest_framework import status
from rest_framework.test import APIClient

from account.authorization import PERMISSIONS
from account.models import User
from account.tests.helpers import client_for, grant, join_global_role, make_global_role

pytestmark = pytest.mark.django_db


@pytest.fixture
def person():
    return baker.make(User, email="ada@example.com", first_name="Ada", last_name="Lovelace", is_service_account=False)


def _new_user(**names):
    return {"email": "new@example.com", "password": "a-long-password-1", "is_active": True, "is_admin": False, **names}


class TestUserNames:
    def test_a_user_is_created_with_names(self, admin_api_client):
        response = admin_api_client.post(reverse("user_list"), _new_user(first_name="Grace", last_name="Hopper"))

        assert response.status_code == status.HTTP_201_CREATED
        created = User.objects.get(email="new@example.com")
        assert (created.first_name, created.last_name) == ("Grace", "Hopper")
        assert (response.data["first_name"], response.data["last_name"]) == ("Grace", "Hopper")

    def test_names_are_optional_on_create(self, admin_api_client):
        response = admin_api_client.post(reverse("user_list"), _new_user())

        assert response.status_code == status.HTTP_201_CREATED
        created = User.objects.get(email="new@example.com")
        assert (created.first_name, created.last_name) == ("", "")

    def test_a_name_longer_than_the_column_is_refused_under_its_field(self, admin_api_client):
        response = admin_api_client.post(reverse("user_list"), _new_user(first_name="x" * 151))

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "first_name" in response.data

    def test_the_list_and_the_detail_carry_names(self, admin_api_client, person):
        listed = admin_api_client.get(reverse("user_list")).data["results"]
        detail = admin_api_client.get(reverse("user_details", args=[person.id])).data

        row = next(row for row in listed if row["id"] == person.id)
        assert (row["first_name"], row["last_name"]) == ("Ada", "Lovelace")
        assert (detail["first_name"], detail["last_name"]) == ("Ada", "Lovelace")

    def test_change_user_holder_renames_a_person_and_nothing_else_changes(self, user, person):
        grant(user, PERMISSIONS.USER.CHANGE)

        response = client_for(user).patch(reverse("user_details", args=[person.id]), {"last_name": "King"})

        assert response.status_code == status.HTTP_200_OK
        person.refresh_from_db()
        assert (person.first_name, person.last_name, person.email) == ("Ada", "King", "ada@example.com")

    def test_role_members_name_each_member(self, admin_api_client, person):
        role = make_global_role("Reporting")
        join_global_role(person, role)

        response = admin_api_client.get(reverse("global_role_member_list", args=[role.id]))

        assert (response.data[0]["first_name"], response.data[0]["last_name"]) == ("Ada", "Lovelace")


class TestOwnNames:
    def test_the_account_carries_your_names(self, person):
        response = client_for(person).get(reverse("account"))

        assert (response.data["first_name"], response.data["last_name"]) == ("Ada", "Lovelace")

    def test_anyone_signed_in_can_rename_themselves(self, person):
        response = client_for(person).patch(reverse("account"), {"first_name": "Augusta", "last_name": ""})

        assert response.status_code == status.HTTP_200_OK
        assert (response.data["first_name"], response.data["last_name"]) == ("Augusta", "")
        person.refresh_from_db()
        assert (person.first_name, person.last_name) == ("Augusta", "")

    def test_only_names_change_through_your_own_account(self, person):
        response = client_for(person).patch(
            reverse("account"), {"first_name": "Augusta", "email": "other@example.com", "is_admin": True}
        )

        assert response.status_code == status.HTTP_200_OK
        person.refresh_from_db()
        assert (person.first_name, person.email, person.is_superuser) == ("Augusta", "ada@example.com", False)

    def test_a_name_longer_than_the_column_is_refused(self, person):
        response = client_for(person).patch(reverse("account"), {"last_name": "x" * 151})

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "last_name" in response.data

    def test_a_service_account_cannot_name_itself(self):
        bot = baker.make(User, is_service_account=True)

        response = client_for(bot).patch(reverse("account"), {"first_name": "Ada"})

        assert response.status_code == status.HTTP_403_FORBIDDEN
        bot.refresh_from_db()
        assert bot.first_name == ""

    def test_renaming_needs_a_sign_in(self):
        response = APIClient().patch(reverse("account"), {"first_name": "Nobody"})

        assert response.status_code == status.HTTP_401_UNAUTHORIZED
