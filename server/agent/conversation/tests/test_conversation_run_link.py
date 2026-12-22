import pytest
from django.urls import reverse
from model_bakery import baker

from account.authorization import PERMISSIONS
from account.models import User
from account.tests.helpers import assign_role, client_for, make_role
from agent.models import Agent, AgenticExecution, Conversation

pytestmark = pytest.mark.django_db


def _conversation(user, data_set) -> Conversation:
    return baker.make(Conversation, user=user, agent=baker.make(Agent, dataset=data_set), data_set=data_set)


def _get(user, conversation: Conversation) -> dict:
    return client_for(user).get(reverse("conversation-details", kwargs={"conversation_id": conversation.id})).data


class TestConversationRunLink:
    def test_a_runs_conversation_names_its_run(self, user, data_set):
        conversation = _conversation(user, data_set)
        run = baker.make(AgenticExecution, agent=conversation.agent, conversation=conversation, input={})

        data = _get(user, conversation)

        assert data["agentic_execution_id"] == run.id
        assert data["is_execution_conversation"] is True

    def test_a_chat_has_no_run(self, user, data_set):
        data = _get(user, _conversation(user, data_set))

        assert data["agentic_execution_id"] is None
        assert data["is_execution_conversation"] is False

    def test_a_conversation_reader_who_cannot_see_the_run_gets_no_run_id(self, user, data_set):
        conversation = _conversation(baker.make(User), data_set)
        baker.make(AgenticExecution, agent=conversation.agent, conversation=conversation, input={})
        assign_role(user, data_set, make_role("Chats", PERMISSIONS.CONVERSATION.VIEW_ALL))

        data = _get(user, conversation)

        assert data["is_execution_conversation"] is True
        assert data["agentic_execution_id"] is None

    def test_someone_who_sees_every_run_gets_the_run_id(self, user, data_set):
        conversation = _conversation(baker.make(User), data_set)
        run = baker.make(AgenticExecution, agent=conversation.agent, conversation=conversation, input={})
        assign_role(user, data_set, make_role("Runs", PERMISSIONS.AGENTIC_EXECUTION.VIEW_ALL))

        assert _get(user, conversation)["agentic_execution_id"] == run.id
