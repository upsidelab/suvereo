from datetime import timedelta
from unittest.mock import patch

import pytest
from django.urls import reverse
from django.utils import timezone
from model_bakery import baker

from account.authorization import PERMISSIONS
from account.models import User
from account.tests.helpers import assign_role, client_for, make_role
from agent.models import Agent, AgenticExecution, Conversation, Message
from agent.services import AgentVerificationService

pytestmark = pytest.mark.django_db

# An admin lists every agent, so agents of types no plugin provides stay in the list.


def _ago(days: int):
    return timezone.now() - timedelta(days=days)


def _conversation(agent: Agent, started_days_ago: int, **fields: object) -> Conversation:
    conversation = baker.make(Conversation, agent=agent, data_set=agent.dataset, user=baker.make(User), **fields)
    Conversation.all_objects.filter(pk=conversation.pk).update(started_at=_ago(started_days_ago))
    return conversation


def _message(conversation: Conversation, days_ago: int) -> None:
    message = baker.make(Message, conversation=conversation)
    Message.objects.filter(pk=message.pk).update(created_at=_ago(days_ago))


def _last_activity(admin_api_client, agent: Agent) -> str | None:
    response = admin_api_client.get(reverse("agents"), {"dataset": agent.dataset_id})
    return next(row for row in response.data if row["id"] == agent.id)["last_activity_at"]


def _iso(moment) -> str:
    return moment.isoformat().replace("+00:00", "Z")


@pytest.fixture
def agent(data_set):
    return baker.make(Agent, dataset=data_set, deleted_at=None)


class TestAgentLastActivity:
    def test_is_null_for_an_agent_nobody_used(self, admin_api_client, agent):
        assert _last_activity(admin_api_client, agent) is None

    def test_is_the_latest_message_with_the_agent_by_anyone(self, admin_api_client, agent):
        conversation = _conversation(agent, started_days_ago=9)
        _message(conversation, days_ago=2)

        expected = Message.objects.get(conversation=conversation).created_at
        assert _last_activity(admin_api_client, agent) == _iso(expected)

    def test_a_conversation_started_later_than_any_message_counts(self, admin_api_client, agent):
        _message(_conversation(agent, started_days_ago=9), days_ago=8)
        quiet = _conversation(agent, started_days_ago=1)

        quiet.refresh_from_db()
        assert _last_activity(admin_api_client, agent) == _iso(quiet.started_at)

    def test_a_runs_steps_count(self, admin_api_client, agent):
        _conversation(agent, started_days_ago=5)
        run_conversation = _conversation(agent, started_days_ago=4)
        baker.make(AgenticExecution, agent=agent, conversation=run_conversation, input={})
        _message(run_conversation, days_ago=1)

        expected = Message.objects.get(conversation=run_conversation).created_at
        assert _last_activity(admin_api_client, agent) == _iso(expected)

    def test_each_agent_has_its_own_activity(self, admin_api_client, agent):
        busier = baker.make(Agent, dataset=agent.dataset, deleted_at=None)
        unused = baker.make(Agent, dataset=agent.dataset, deleted_at=None)
        conversation = _conversation(agent, started_days_ago=9)
        _message(conversation, days_ago=5)
        newer_conversation = _conversation(busier, started_days_ago=2)
        _message(newer_conversation, days_ago=1)

        assert _last_activity(admin_api_client, agent) == _iso(
            Message.objects.get(conversation=conversation).created_at
        )
        expected = Message.objects.get(conversation=newer_conversation).created_at
        assert _last_activity(admin_api_client, busier) == _iso(expected)
        assert _last_activity(admin_api_client, unused) is None

    def test_an_agent_viewer_sees_activity_in_chats_they_cannot_open(self, user, agent):
        assign_role(user, agent.dataset, make_role("Agents", PERMISSIONS.AGENT.VIEW))
        someone_elses_chat = _conversation(agent, started_days_ago=3)
        assert not Conversation.objects.visible_to(user).filter(pk=someone_elses_chat.pk).exists()

        with patch.object(AgentVerificationService, "verify"):  # keeps the test agent's unknown type listed
            last_activity = _last_activity(client_for(user), agent)

        someone_elses_chat.refresh_from_db()
        assert last_activity == _iso(someone_elses_chat.started_at)

    def test_temporary_conversations_do_not_count(self, admin_api_client, agent):
        evaluation = _conversation(agent, started_days_ago=0, is_temporary=True)
        _message(evaluation, days_ago=0)

        assert _last_activity(admin_api_client, agent) is None
