from itertools import count

import pytest
from model_bakery import baker
from rest_framework import status
from rest_framework.test import APIClient

from account.authorization import PERMISSIONS
from account.models import User
from account.tests.helpers import assign_role, client_for, grant, make_role
from agent.always_on_agent.services import AlwaysOnAgentService
from agent.always_on_agent.tests.fake_agent import FakeAlwaysOnAgentDefinition
from agent.models import AlwaysOnAgentEvent, AlwaysOnAgentInstanceOwner

PUSH_EVENTS = PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.PUSH_EVENTS
MANAGE = PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.MANAGE
VIEW_ALL = PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.VIEW_ALL
MANAGE_ALL = PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.MANAGE_ALL
USER_VIEW = PERMISSIONS.USER.VIEW
SERVICE_ACCOUNT_VIEW = PERMISSIONS.SERVICE_ACCOUNT.VIEW

pytestmark = pytest.mark.django_db

role_numbers = count()


def member(data_set, *codenames: str, service_account: bool = False):
    account = baker.make(User, is_service_account=service_account)
    assign_role(account, data_set, make_role(f"member-role-{next(role_numbers)}", *codenames))
    return account


def owners_url(instance, user=None):
    base = f"/api/always-on-agent-instances/{instance.pk}/owners/"
    return base if user is None else f"{base}{user.pk}/"


def add_owner(client, instance, account):
    return client.post(owners_url(instance), {"user": account.pk}, format="json")


def push(client, instance):
    body = {"type": "order.created", "input": {"order_id": 1}}
    return client.post(f"/api/always-on-agent-instances/{instance.pk}/events/", body, format="json")


@pytest.fixture
def manager(instance, user, data_set):
    assign_role(user, data_set, make_role(f"manager-role-{next(role_numbers)}", PUSH_EVENTS, MANAGE))
    return grant(user, USER_VIEW, SERVICE_ACCOUNT_VIEW)


@pytest.fixture
def pusher(data_set):
    return member(data_set, PUSH_EVENTS)


@pytest.fixture
def second_owner(instance, pusher):
    return AlwaysOnAgentInstanceOwner.objects.create(instance=instance, user=pusher)


class TestStartingAnInstance:
    def test_the_creator_becomes_its_first_owner(self, instance, user):
        assert instance.created_by_user == user
        assert [owner.user for owner in instance.owners.all()] == [user]

    def test_the_instance_exposes_who_created_it(self, instance, user):
        response = client_for(user).get(f"/api/always-on-agent-instances/{instance.pk}/")

        assert response.data["created_by_user"] == user.pk
        assert response.data["created_by_user_email"] == user.email


class TestAddingOwners:
    def test_an_owner_with_manage_adds_a_user(self, instance, manager, pusher):
        response = add_owner(client_for(manager), instance, pusher)

        assert response.status_code == status.HTTP_201_CREATED
        assert (response.data["user"], response.data["added_by"]) == (pusher.pk, manager.pk)
        assert instance.owners.filter(user=pusher).exists()

    def test_an_owner_with_manage_adds_a_service_account(self, instance, manager, data_set):
        bot = member(data_set, PUSH_EVENTS, service_account=True)

        response = add_owner(client_for(manager), instance, bot)

        assert response.status_code == status.HTTP_201_CREATED
        assert response.data["is_service_account"] is True

    def test_a_new_owner_without_push_events_is_accepted_but_cannot_push(self, instance, manager):
        newcomer = baker.make(User)

        assert add_owner(client_for(manager), instance, newcomer).status_code == 201
        assert push(client_for(newcomer), instance).status_code == 403

    @pytest.mark.parametrize(
        "make_new_owner",
        [lambda: baker.make(User, is_active=False), lambda: baker.make(User, is_internal=True)],
        ids=["inactive", "internal"],
    )
    def test_inactive_and_internal_accounts_are_rejected(self, instance, manager, make_new_owner):
        response = add_owner(client_for(manager), instance, make_new_owner())

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert instance.owners.count() == 1

    def test_unknown_user_is_rejected(self, instance, manager):
        assert client_for(manager).post(owners_url(instance), {"user": 0}, format="json").status_code == 400

    def test_missing_user_is_rejected(self, instance, manager):
        assert client_for(manager).post(owners_url(instance), {}, format="json").status_code == 400

    def test_adding_an_existing_owner_is_rejected(self, instance, manager, pusher):
        client = client_for(manager)
        add_owner(client, instance, pusher)

        assert add_owner(client, instance, pusher).status_code == 400
        assert instance.owners.filter(user=pusher).count() == 1

    def test_terminated_instance_gets_409(self, instance, manager, pusher):
        instance.terminate()

        assert add_owner(client_for(manager), instance, pusher).status_code == 409

    def test_an_added_owner_with_manage_can_add_owners_too(self, instance, manager, data_set):
        successor = grant(member(data_set, PUSH_EVENTS, MANAGE), USER_VIEW)
        add_owner(client_for(manager), instance, successor)
        friend = member(data_set, PUSH_EVENTS)

        assert add_owner(client_for(successor), instance, friend).status_code == 201

    def test_unauthenticated_gets_401(self, instance, pusher):
        assert APIClient().post(owners_url(instance), {"user": pusher.pk}, format="json").status_code == 401

    def test_owner_without_manage_gets_403(self, instance, user, pusher):
        grant(user, PUSH_EVENTS)

        assert add_owner(client_for(user), instance, pusher).status_code == 403

    def test_owner_service_account_holding_only_push_events_gets_403(self, instance, data_set, pusher):
        bot = member(data_set, PUSH_EVENTS, service_account=True)
        AlwaysOnAgentInstanceOwner.objects.create(instance=instance, user=bot)

        assert add_owner(client_for(bot), instance, pusher).status_code == 403

    def test_manage_without_being_an_owner_gets_404(self, instance, pusher, data_set):
        outsider = member(data_set, PUSH_EVENTS, MANAGE)

        assert add_owner(client_for(outsider), instance, pusher).status_code == 404

    def test_view_all_with_manage_but_not_an_owner_gets_403(self, instance, pusher, data_set):
        watcher = member(data_set, PUSH_EVENTS, MANAGE, VIEW_ALL)

        assert add_owner(client_for(watcher), instance, pusher).status_code == 403

    def test_view_all_alone_gets_403(self, instance, pusher, data_set):
        assert add_owner(client_for(member(data_set, VIEW_ALL)), instance, pusher).status_code == 403

    def test_manage_all_holder_who_is_not_an_owner_adds_owners(self, instance, pusher, data_set):
        manager_of_all = grant(member(data_set, MANAGE_ALL, VIEW_ALL), USER_VIEW)

        assert add_owner(client_for(manager_of_all), instance, pusher).status_code == 201

    @pytest.mark.parametrize(
        ("viewing", "adds_user", "adds_service_account"),
        [
            ((), False, False),
            ((USER_VIEW,), True, False),
            ((SERVICE_ACCOUNT_VIEW,), False, True),
            ((USER_VIEW, SERVICE_ACCOUNT_VIEW), True, True),
        ],
        ids=["neither", "users-only", "service-accounts-only", "both"],
    )
    def test_the_owner_added_must_be_someone_the_caller_may_see(
        self, instance, user, data_set, viewing, adds_user, adds_service_account
    ):
        assign_role(user, data_set, make_role(f"manager-role-{next(role_numbers)}", MANAGE))
        if viewing:
            grant(user, *viewing)
        client = client_for(user)
        person = baker.make(User)
        bot = baker.make(User, is_service_account=True)

        assert (add_owner(client, instance, person).status_code == 201) is adds_user
        assert (add_owner(client, instance, bot).status_code == 201) is adds_service_account

    def test_an_account_the_caller_may_not_see_is_indistinguishable_from_a_missing_one(self, instance, user, data_set):
        assign_role(user, data_set, make_role(f"manager-role-{next(role_numbers)}", MANAGE))
        client = client_for(user)
        hidden = baker.make(User)

        hidden_response = add_owner(client, instance, hidden)
        missing_response = client.post(owners_url(instance), {"user": 0}, format="json")

        assert (hidden_response.status_code, hidden_response.data) == (
            missing_response.status_code,
            missing_response.data,
        )
        assert not instance.owners.filter(user=hidden).exists()

    def test_admin_who_is_not_an_owner_adds_owners(self, instance, admin_user, pusher):
        assert add_owner(client_for(admin_user), instance, pusher).status_code == 201

    def test_stranger_gets_404(self, instance, pusher):
        assert add_owner(client_for(baker.make(User)), instance, pusher).status_code == 404


class TestListingOwners:
    def test_an_owner_with_manage_lists_the_owners(self, instance, manager, second_owner, pusher):
        response = client_for(manager).get(owners_url(instance))

        assert response.status_code == status.HTTP_200_OK
        assert [row["user"] for row in response.data] == [manager.pk, pusher.pk]
        assert response.data[1]["user_email"] == pusher.email

    def test_view_all_holder_lists_the_owners(self, instance, data_set):
        assert client_for(member(data_set, VIEW_ALL)).get(owners_url(instance)).status_code == 200

    def test_an_owner_without_manage_lists_the_owners(self, instance, second_owner, pusher):
        response = client_for(pusher).get(owners_url(instance))

        assert response.status_code == status.HTTP_200_OK
        assert len(response.data) == 2

    def test_manage_without_being_an_owner_or_viewing_all_gets_404(self, instance, data_set):
        assert client_for(member(data_set, MANAGE)).get(owners_url(instance)).status_code == 404

    def test_manage_all_holder_lists_the_owners(self, instance, data_set):
        assert client_for(member(data_set, VIEW_ALL, MANAGE_ALL)).get(owners_url(instance)).status_code == 200

    def test_stranger_gets_404(self, instance):
        assert client_for(baker.make(User)).get(owners_url(instance)).status_code == 404

    def test_unauthenticated_gets_401(self, instance):
        assert APIClient().get(owners_url(instance)).status_code == 401


class TestRemovingOwners:
    def test_an_owner_with_manage_removes_another_owner(self, instance, manager, second_owner, pusher):
        response = client_for(manager).delete(owners_url(instance, pusher))

        assert response.status_code == status.HTTP_204_NO_CONTENT
        assert not instance.owners.filter(user=pusher).exists()

    def test_an_owner_can_remove_the_creator(self, instance, user, second_owner, data_set, pusher):
        assign_role(pusher, data_set, make_role(f"manager-role-{next(role_numbers)}", MANAGE))

        assert client_for(pusher).delete(owners_url(instance, user)).status_code == 204
        assert client_for(user).get(f"/api/always-on-agent-instances/{instance.pk}/").status_code == 404

    def test_removing_someone_who_is_not_an_owner_gets_404(self, instance, manager, pusher):
        assert client_for(manager).delete(owners_url(instance, pusher)).status_code == 404

    def test_owner_without_manage_gets_403(self, instance, second_owner, pusher, user):
        grant(user, PUSH_EVENTS)

        assert client_for(pusher).delete(owners_url(instance, user)).status_code == 403
        assert instance.owners.filter(user=user).exists()

    def test_view_all_holder_gets_403(self, instance, data_set, user):
        assert client_for(member(data_set, VIEW_ALL)).delete(owners_url(instance, user)).status_code == 403

    def test_manage_all_holder_who_is_not_an_owner_removes_owners(self, instance, data_set, user):
        assert client_for(member(data_set, MANAGE_ALL, VIEW_ALL)).delete(owners_url(instance, user)).status_code == 204

    def test_stranger_gets_404(self, instance, user):
        assert client_for(baker.make(User)).delete(owners_url(instance, user)).status_code == 404

    def test_unauthenticated_gets_401(self, instance, user):
        assert APIClient().delete(owners_url(instance, user)).status_code == 401


class TestPushingAsAnOwner:
    def test_the_creator_with_push_events_pushes_and_is_recorded(self, instance, user):
        response = push(client_for(grant(user, PUSH_EVENTS)), instance)

        assert response.status_code == status.HTTP_202_ACCEPTED
        assert response.data["pushed_by"] == user.pk

    def test_an_added_owner_with_push_events_pushes_and_is_recorded(self, instance, second_owner, pusher):
        response = push(client_for(pusher), instance)

        assert response.status_code == status.HTTP_202_ACCEPTED
        assert AlwaysOnAgentEvent.objects.get().pushed_by == pusher

    def test_an_owner_without_push_events_gets_403(self, instance, user):
        assert push(client_for(user), instance).status_code == 403
        assert not AlwaysOnAgentEvent.objects.exists()

    def test_push_events_without_being_an_owner_gets_403(self, instance, data_set):
        watcher = member(data_set, PUSH_EVENTS, VIEW_ALL)

        assert push(client_for(watcher), instance).status_code == 403

    def test_a_removed_owner_no_longer_sees_the_instance(self, instance, second_owner, pusher):
        second_owner.delete()

        assert push(client_for(pusher), instance).status_code == 404

    def test_owning_one_instance_does_not_reach_another(self, agent, instance, second_owner, pusher):
        other = AlwaysOnAgentService().start_instance(
            agent, baker.make(User), FakeAlwaysOnAgentDefinition.ALWAYS_ON_AGENT_KEY
        )

        assert push(client_for(pusher), other).status_code == 404

    def test_an_owner_sees_the_instance_its_events_and_the_list(self, instance, second_owner, pusher):
        client = client_for(pusher)

        assert client.get(f"/api/always-on-agent-instances/{instance.pk}/").status_code == 200
        assert client.get(f"/api/always-on-agent-instances/{instance.pk}/events/").status_code == 200
        assert [row["id"] for row in client.get("/api/always-on-agent-instances/").data["results"]] == [instance.pk]

    def test_an_instance_with_several_owners_is_listed_once(self, instance, second_owner):
        response = client_for(grant(baker.make(User), VIEW_ALL)).get("/api/always-on-agent-instances/")

        assert len(response.data["results"]) == 1

    def test_deleting_an_owner_removes_the_row_but_keeps_their_events(self, instance, second_owner, pusher):
        push(client_for(pusher), instance)

        pusher.delete()

        assert instance.owners.count() == 1
        assert AlwaysOnAgentEvent.objects.get().pushed_by is None


class TestControllingAsAnOwner:
    @pytest.mark.parametrize("action", ["pause", "resume", "terminate"])
    def test_an_owner_without_manage_gets_403(self, instance, second_owner, pusher, action):
        response = client_for(pusher).post(f"/api/always-on-agent-instances/{instance.pk}/{action}/")

        assert response.status_code == status.HTTP_403_FORBIDDEN

    def test_an_added_owner_with_manage_pauses_and_resumes(self, instance, second_owner, pusher, data_set):
        assign_role(pusher, data_set, make_role(f"manager-role-{next(role_numbers)}", MANAGE))
        client = client_for(pusher)

        assert client.post(f"/api/always-on-agent-instances/{instance.pk}/pause/").status_code == 200
        assert client.post(f"/api/always-on-agent-instances/{instance.pk}/resume/").status_code == 200


class TestIsOwnerFlag:
    def test_an_owner_sees_the_flag_on_the_detail_and_the_list(self, instance, user):
        client = client_for(user)

        assert client.get(f"/api/always-on-agent-instances/{instance.pk}/").data["is_owner"] is True
        assert [row["is_owner"] for row in client.get("/api/always-on-agent-instances/").data["results"]] == [True]

    def test_someone_who_only_views_all_is_not_flagged(self, instance, data_set):
        client = client_for(member(data_set, VIEW_ALL))

        assert client.get(f"/api/always-on-agent-instances/{instance.pk}/").data["is_owner"] is False
        assert [row["is_owner"] for row in client.get("/api/always-on-agent-instances/").data["results"]] == [False]

    def test_the_flag_follows_ownership_being_removed(self, instance, user, data_set):
        instance.owners.filter(user=user).delete()
        watcher = grant(user, VIEW_ALL)

        assert client_for(watcher).get(f"/api/always-on-agent-instances/{instance.pk}/").data["is_owner"] is False

    def test_starting_an_instance_returns_the_caller_as_owner(self, agent, user, fake_definition_registered):
        grant(user, PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.CREATE)
        body = {"always_on_agent_key": FakeAlwaysOnAgentDefinition.ALWAYS_ON_AGENT_KEY}

        response = client_for(user).post(f"/api/agents/{agent.pk}/always-on-agent-instances/", body, format="json")

        assert response.data["is_owner"] is True
