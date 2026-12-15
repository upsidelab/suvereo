import pytest
from django.core.exceptions import ImproperlyConfigured
from django.db import connection
from django.test.utils import CaptureQueriesContext
from django.urls import reverse
from model_bakery import baker

from account.authorization import PERMISSIONS
from account.models import User
from account.serializers import ServiceAccountSerializer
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

URL = reverse("service_account_list")


@pytest.fixture
def service_account():
    return baker.make(User, is_service_account=True, is_superuser=False)


CAN_READ_ROLES = (PERMISSIONS.GLOBAL_ROLE.VIEW, PERMISSIONS.DATA_SET_ROLE.VIEW, PERMISSIONS.GROUP.VIEW)


@pytest.fixture
def viewer(user):
    return grant(user, PERMISSIONS.SERVICE_ACCOUNT.VIEW, *CAN_READ_ROLES)


@pytest.fixture
def riverside():
    return baker.make(DataSet, name="Riverside Clinic")


def _roles_of(response, account):
    return next(result["roles"] for result in response.data["results"] if result["id"] == account.id)


def _see(viewer, data_set):
    assign_role(viewer, data_set, make_role(f"member-of-{data_set.id}"))


class TestRolesHeld:
    def test_an_account_with_no_roles_holds_an_empty_list(self, viewer, service_account):
        response = client_for(viewer).get(URL)

        assert _roles_of(response, service_account) == []

    def test_a_global_role_held_directly_names_no_workspace_and_no_group(self, viewer, service_account):
        role = make_global_role("Reporting")
        join_global_role(service_account, role)

        response = client_for(viewer).get(URL)

        assert _roles_of(response, service_account) == [
            {"id": role.id, "name": "Reporting", "scope": "global", "data_set": None, "via_group": None}
        ]

    def test_a_global_role_held_through_a_group_names_the_group(self, viewer, service_account):
        role = make_global_role("Reporting")
        group = make_group("Bots", role)
        join_group(service_account, group)

        response = client_for(viewer).get(URL)

        assert _roles_of(response, service_account) == [
            {
                "id": role.id,
                "name": "Reporting",
                "scope": "global",
                "data_set": None,
                "via_group": {"id": group.id, "name": "Bots"},
            }
        ]

    def test_a_workspace_role_held_directly_names_the_workspace(self, viewer, service_account, riverside):
        _see(viewer, riverside)
        role = make_role("Agent Interaction")
        assign_role(service_account, riverside, role)

        response = client_for(viewer).get(URL)

        assert _roles_of(response, service_account) == [
            {
                "id": role.id,
                "name": "Agent Interaction",
                "scope": "data_set",
                "data_set": {"id": riverside.id, "name": "Riverside Clinic"},
                "via_group": None,
            }
        ]

    def test_a_workspace_role_held_through_a_group_names_both(self, viewer, service_account, riverside):
        _see(viewer, riverside)
        role = make_role("Agent Interaction")
        group = make_group("Bots")
        assign_role(group, riverside, role)
        join_group(service_account, group)

        response = client_for(viewer).get(URL)

        assert _roles_of(response, service_account) == [
            {
                "id": role.id,
                "name": "Agent Interaction",
                "scope": "data_set",
                "data_set": {"id": riverside.id, "name": "Riverside Clinic"},
                "via_group": {"id": group.id, "name": "Bots"},
            }
        ]

    def test_a_role_held_both_directly_and_through_a_group_is_listed_once_for_each(self, viewer, service_account):
        role = make_global_role("Reporting")
        join_global_role(service_account, role)
        join_group(service_account, make_group("Bots", role))

        response = client_for(viewer).get(URL)

        assert [entry["via_group"] for entry in _roles_of(response, service_account)] == [
            None,
            {"id": service_account.user_groups.get().id, "name": "Bots"},
        ]


class TestRolesHeldVisibility:
    def test_workspace_roles_are_left_out_where_the_caller_cannot_see_the_workspace(
        self, viewer, service_account, riverside
    ):
        hidden = baker.make(DataSet, name="Hidden Clinic")
        _see(viewer, riverside)
        assign_role(service_account, riverside, make_role("Agent Interaction"))
        assign_role(service_account, hidden, make_role("Knowledge"))
        group = make_group("Bots")
        assign_role(group, hidden, make_role("Ingestion"))
        join_group(service_account, group)

        response = client_for(viewer).get(URL)

        assert [entry["data_set"]["name"] for entry in _roles_of(response, service_account)] == ["Riverside Clinic"]

    def test_a_caller_who_sees_every_workspace_gets_every_workspace_role(self, user, service_account, riverside):
        grant(user, PERMISSIONS.SERVICE_ACCOUNT.VIEW, PERMISSIONS.DATA_SET.VIEW, *CAN_READ_ROLES)
        assign_role(service_account, riverside, make_role("Agent Interaction"))

        response = client_for(user).get(URL)

        assert [entry["data_set"]["name"] for entry in _roles_of(response, service_account)] == ["Riverside Clinic"]

    @pytest.fixture
    def holding_every_kind_of_role(self, service_account, riverside):
        group = make_group("Bots", make_global_role("Group Reporting"))
        assign_role(group, riverside, make_role("Group Ingestion"))
        join_group(service_account, group)
        join_global_role(service_account, make_global_role("Reporting"))
        assign_role(service_account, riverside, make_role("Agent Interaction"))
        return service_account

    @pytest.mark.parametrize(
        ("missing", "left_out"),
        [
            (PERMISSIONS.GLOBAL_ROLE.VIEW, {"Reporting", "Group Reporting"}),
            (PERMISSIONS.DATA_SET_ROLE.VIEW, {"Agent Interaction", "Group Ingestion"}),
            (PERMISSIONS.GROUP.VIEW, {"Group Reporting", "Group Ingestion"}),
        ],
    )
    def test_entries_naming_something_the_caller_cannot_read_are_left_out(
        self, user, holding_every_kind_of_role, riverside, missing, left_out
    ):
        _see(user, riverside)
        grant(user, PERMISSIONS.SERVICE_ACCOUNT.VIEW, *(code for code in CAN_READ_ROLES if code != missing))

        response = client_for(user).get(URL)

        everything = {"Reporting", "Group Reporting", "Agent Interaction", "Group Ingestion"}
        assert {entry["name"] for entry in _roles_of(response, holding_every_kind_of_role)} == everything - left_out

    def test_roles_are_null_for_a_caller_who_can_read_no_kind_of_role(self, user, holding_every_kind_of_role):
        grant(user, PERMISSIONS.SERVICE_ACCOUNT.VIEW, PERMISSIONS.GROUP.VIEW)

        response = client_for(user).get(URL)

        assert _roles_of(response, holding_every_kind_of_role) is None

    def test_serializing_without_a_request_is_refused(self, service_account):
        with pytest.raises(ImproperlyConfigured):
            ServiceAccountSerializer(service_account).to_representation(service_account)


class TestRolesHeldOrder:
    def test_global_roles_come_first_then_workspaces_by_name_then_roles_by_name(
        self, admin_api_client, service_account
    ):
        zebra = baker.make(DataSet, name="zebra Clinic")
        alder = baker.make(DataSet, name="Alder Clinic")
        assign_role(service_account, zebra, make_role("Agent Interaction"))
        assign_role(service_account, alder, make_role("Knowledge"))
        assign_role(service_account, alder, make_role("ingestion"))
        join_global_role(service_account, make_global_role("Reporting"))
        join_global_role(service_account, make_global_role("Audit"))

        response = admin_api_client.get(URL)

        assert [
            (entry["name"], (entry["data_set"] or {}).get("name")) for entry in _roles_of(response, service_account)
        ] == [
            ("Audit", None),
            ("Reporting", None),
            ("ingestion", "Alder Clinic"),
            ("Knowledge", "Alder Clinic"),
            ("Agent Interaction", "zebra Clinic"),
        ]


class TestRolesHeldQueries:
    def _holding_every_kind_of_role(self, data_set):
        account = baker.make(User, is_service_account=True, is_superuser=False)
        join_global_role(account, make_global_role(f"global-{account.id}"))
        assign_role(account, data_set, make_role(f"direct-{account.id}"))
        group = make_group(f"group-{account.id}", make_global_role(f"group-global-{account.id}"))
        assign_role(group, data_set, make_role(f"group-direct-{account.id}"))
        join_group(account, group)
        return account

    @pytest.fixture(params=["admin", "viewer"])
    def caller(self, request, admin_user, viewer, riverside):
        if request.param == "viewer":
            _see(viewer, riverside)
        return admin_user if request.param == "admin" else viewer

    # A fresh instance each time, so permissions cached on the last one cannot hide queries.
    def _queries_to_list(self, caller):
        client = client_for(User.objects.get(pk=caller.pk))
        with CaptureQueriesContext(connection) as queries:
            response = client.get(URL)
        assert response.status_code == 200
        return len(queries)

    def test_the_number_of_queries_does_not_grow_with_the_number_of_accounts(self, caller, riverside):
        self._holding_every_kind_of_role(riverside)
        one_account = self._queries_to_list(caller)

        for _ in range(3):
            self._holding_every_kind_of_role(riverside)

        assert self._queries_to_list(caller) == one_account
