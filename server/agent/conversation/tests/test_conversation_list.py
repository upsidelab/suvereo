from datetime import timedelta
from unittest.mock import patch

import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext
from django.urls import reverse
from django.utils import timezone
from model_bakery import baker
from rest_framework import status

from account.authorization import PERMISSIONS
from account.models import User
from account.tests.helpers import assign_role, client_for, make_role
from agent.core.registries.agents.agent_registry import AgentRegistry
from agent.models import Agent, Conversation, Message

pytestmark = pytest.mark.django_db


@pytest.fixture
def agent(data_set):
    return baker.make(Agent, dataset=data_set)


@pytest.fixture
def reader(user, data_set):
    assign_role(user, data_set, make_role("Chats", PERMISSIONS.CONVERSATION.VIEW_ALL))
    return user


def _chat(agent: Agent, owner: User, started_days_ago: int = 0) -> Conversation:
    chat = baker.make(Conversation, user=owner, agent=agent, data_set=agent.dataset)
    Conversation.objects.filter(pk=chat.pk).update(started_at=timezone.now() - timedelta(days=started_days_ago))
    return chat


def _message(chat: Conversation, days_ago: int) -> Message:
    message = baker.make(Message, conversation=chat)
    Message.objects.filter(pk=message.pk).update(created_at=timezone.now() - timedelta(days=days_ago))
    return message


def _list(user: User, query: str = ""):
    return client_for(user).get(reverse("conversation-list") + query)


def _ids(user: User, query: str = "") -> list[int]:
    response = _list(user, query)
    assert response.status_code == status.HTTP_200_OK, response.data
    return [row["id"] for row in response.data["results"]]


class TestMine:
    def test_mine_keeps_only_the_callers_chats(self, reader, agent):
        own = _chat(agent, reader)
        _chat(agent, baker.make(User))

        assert _ids(reader, "?mine=true") == [own.id]

    def test_a_mine_value_it_cannot_read_is_refused(self, reader):
        assert _list(reader, "?mine=1").status_code == status.HTTP_400_BAD_REQUEST

    def test_a_malformed_id_is_refused(self, reader):
        assert _list(reader, "?agent_id=1.5").status_code == status.HTTP_400_BAD_REQUEST


class TestLastActivity:
    def test_is_the_latest_message(self, reader, agent):
        chat = _chat(agent, reader, started_days_ago=5)
        _message(chat, days_ago=4)
        latest = _message(chat, days_ago=1)

        row = _list(reader).data["results"][0]

        latest.refresh_from_db()
        assert row["last_activity_at"] == latest.created_at.isoformat().replace("+00:00", "Z")

    def test_is_the_start_when_nothing_was_said(self, reader, agent):
        chat = _chat(agent, reader, started_days_ago=2)

        row = _list(reader).data["results"][0]

        chat.refresh_from_db()
        assert row["last_activity_at"] == chat.started_at.isoformat().replace("+00:00", "Z")

    def test_orders_the_list_most_recently_active_first_when_asked(self, reader, agent):
        started_long_ago_but_busy = _chat(agent, reader, started_days_ago=30)
        _message(started_long_ago_but_busy, days_ago=0)
        started_recently_and_quiet = _chat(agent, reader, started_days_ago=3)

        assert _ids(reader, "?ordering=-last_activity_at") == [
            started_long_ago_but_busy.id,
            started_recently_and_quiet.id,
        ]

    def test_keeps_newest_started_first_by_default(self, reader, agent):
        started_long_ago_but_busy = _chat(agent, reader, started_days_ago=30)
        _message(started_long_ago_but_busy, days_ago=0)
        started_recently_and_quiet = _chat(agent, reader, started_days_ago=3)

        assert _ids(reader) == [started_recently_and_quiet.id, started_long_ago_but_busy.id]

    @pytest.mark.parametrize(("ordering", "newest_first"), [("-last_activity_at", True), ("last_activity_at", False)])
    def test_chats_active_at_the_same_moment_keep_a_stable_order(self, reader, agent, ordering, newest_first):
        chats = [_chat(agent, reader) for _ in range(5)]
        Conversation.objects.filter(pk__in=[chat.pk for chat in chats]).update(started_at=timezone.now())

        assert _ids(reader, f"?ordering={ordering}") == sorted((chat.id for chat in chats), reverse=newest_first)


class TestListCost:
    def test_reads_the_agent_registry_once(self, reader, agent):
        for _ in range(3):
            _chat(agent, reader)

        with patch.object(AgentRegistry, "display_names_by_type", return_value={}) as names:
            _list(reader)

        assert names.call_count == 1

    def test_the_query_count_does_not_grow_with_the_rows(self, reader, data_set):
        _chat(baker.make(Agent, dataset=data_set), baker.make(User))
        _list(reader)  # warms the per-process caches, such as permission lookups

        with CaptureQueriesContext(connection) as one_row:
            _list(reader)
        for _ in range(3):
            _chat(baker.make(Agent, dataset=data_set), baker.make(User))
        with CaptureQueriesContext(connection) as four_rows:
            _list(reader)

        assert len(four_rows) == len(one_row)
