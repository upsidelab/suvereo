import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext
from django.urls import reverse
from model_bakery import baker

from account.authorization import PERMISSIONS
from account.models import User
from account.tests.helpers import (
    assign_role,
    client_for,
    grant,
    join_global_role,
    join_group,
    make_global_role,
    make_group,
    make_role,
)
from catalog.models import DataSet

pytestmark = pytest.mark.django_db

URL = reverse("account")


@pytest.fixture
def riverside():
    return baker.make(DataSet, name="Riverside Clinic")


def _role_names(response):
    return [
        (entry["name"], (entry["data_set"] or {}).get("name"), entry["via_group"]) for entry in response.data["roles"]
    ]


class TestOwnRoles:
    def test_you_read_every_role_you_hold_without_any_view_permission(self, user, riverside):
        join_global_role(user, make_global_role("Reporting"))
        assign_role(user, riverside, make_role("Agent Interaction"))
        group = make_group("Nurses")
        assign_role(group, riverside, make_role("Knowledge"))
        join_group(user, group)

        response = client_for(user).get(URL)

        assert _role_names(response) == [
            ("Reporting", None, None),
            ("Agent Interaction", "Riverside Clinic", None),
            ("Knowledge", "Riverside Clinic", {"id": group.id, "name": "Nurses"}),
        ]

    def test_holding_nothing_is_an_empty_list(self, user):
        response = client_for(user).get(URL)

        assert response.data["roles"] == []

    def test_a_service_account_reads_its_own_roles(self):
        bot = baker.make(User, is_service_account=True)
        join_global_role(bot, make_global_role("Reporting"))

        response = client_for(bot).get(URL)

        assert [entry["name"] for entry in response.data["roles"]] == ["Reporting"]

    def test_renaming_answers_with_your_roles(self, user):
        join_global_role(user, make_global_role("Reporting"))

        response = client_for(user).patch(URL, {"first_name": "Ada"})

        assert [entry["name"] for entry in response.data["roles"]] == ["Reporting"]


class TestYourOwnPersonPage:
    def test_your_own_detail_shows_your_roles_and_groups_without_role_or_group_view(self, user):
        grant(user, PERMISSIONS.USER.VIEW)
        join_group(user, make_group("Nurses", make_global_role("Reporting")))

        response = client_for(user).get(reverse("user_details", args=[user.id]))

        assert "Reporting" in [entry["name"] for entry in response.data["roles"]]
        assert [group["name"] for group in response.data["groups"]] == ["Nurses"]

    def test_someone_elses_detail_still_hides_what_you_cannot_read(self, user):
        grant(user, PERMISSIONS.USER.VIEW)
        other = baker.make(User, is_service_account=False)
        join_group(other, make_group("Nurses", make_global_role("Reporting")))

        response = client_for(user).get(reverse("user_details", args=[other.id]))

        assert response.data["roles"] is None
        assert response.data["groups"] is None


class TestYourOwnServiceAccountRow:
    @pytest.fixture
    def bot(self):
        bot = baker.make(User, is_service_account=True, is_superuser=False)
        join_group(bot, make_group("Bots", make_global_role("Reporting")))
        return grant(bot, PERMISSIONS.SERVICE_ACCOUNT.VIEW)

    def test_your_own_row_in_the_list_shows_your_roles(self, bot):
        response = client_for(bot).get(reverse("service_account_list"))

        own_row = next(row for row in response.data["results"] if row["id"] == bot.id)
        assert "Reporting" in [entry["name"] for entry in own_row["roles"]]

    def test_your_own_detail_shows_your_groups(self, bot):
        response = client_for(bot).get(reverse("service_account_details", args=[bot.id]))

        assert [group["name"] for group in response.data["groups"]] == ["Bots"]


class TestTemporaryWorkspaces:
    def test_a_role_on_a_temporary_workspace_is_never_listed(self, user):
        sandbox = baker.make(DataSet, name="Evaluation sandbox", is_temporary=True)
        assign_role(user, sandbox, make_role("Agent Interaction"))
        group = make_group("Evaluators")
        assign_role(group, sandbox, make_role("Knowledge"))
        join_group(user, group)

        response = client_for(user).get(URL)

        assert response.data["roles"] == []

    def test_a_caller_who_sees_every_workspace_does_not_see_temporary_ones(self, admin_api_client):
        bot = baker.make(User, is_service_account=True, is_superuser=False)
        assign_role(bot, baker.make(DataSet, is_temporary=True), make_role("Agent Interaction"))

        response = admin_api_client.get(reverse("service_account_details", args=[bot.id]))

        assert response.data["roles"] == []


class TestFreshReads:
    def test_a_second_read_on_the_same_client_sees_a_role_granted_in_between(self, user):
        client = client_for(user)
        client.get(URL)

        join_global_role(user, make_global_role("Reporting"))

        assert [entry["name"] for entry in client.get(URL).data["roles"]] == ["Reporting"]


class TestOwnRolesQueries:
    def _queries_to_read(self, user):
        client = client_for(User.objects.get(pk=user.pk))
        with CaptureQueriesContext(connection) as queries:
            assert client.get(URL).status_code == 200
        return len(queries)

    def _join_a_group_with_roles(self, user, data_set, number):
        group = make_group(f"group-{number}", make_global_role(f"global-{number}"))
        assign_role(group, data_set, make_role(f"workspace-{number}"))
        join_group(user, group)

    def test_the_number_of_queries_does_not_grow_with_your_groups(self, user, riverside):
        self._join_a_group_with_roles(user, riverside, 0)
        one_group = self._queries_to_read(user)

        for number in range(1, 4):
            self._join_a_group_with_roles(user, riverside, number)

        assert self._queries_to_read(user) == one_group
