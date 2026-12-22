from unittest.mock import MagicMock, patch

import pytest
from django.core.files.base import ContentFile
from django.db import connection
from django.test.utils import CaptureQueriesContext
from django.urls import reverse
from model_bakery import baker
from rest_framework import status

from account.authorization import PERMISSIONS
from account.tests.helpers import assign_role, client_for, grant, make_role
from agent.conversation.tasks import TaskStatus
from agent.models import Agent, AgenticExecution, AlwaysOnAgentInstance, Conversation
from agent.models.conversation import ConversationFile
from catalog.models import DataSet

pytestmark = pytest.mark.django_db


def _run_conversation(data_set: DataSet, **fields: object) -> Conversation:
    agent = baker.make(Agent, dataset=data_set)
    conversation = baker.make(Conversation, agent=agent, data_set=data_set, **fields)
    baker.make(AgenticExecution, agent=agent, conversation=conversation, input={})
    return conversation


def _see_every_run_in(user, data_set: DataSet) -> None:
    assign_role(user, data_set, make_role("Runs", PERMISSIONS.AGENTIC_EXECUTION.VIEW_ALL))


class TestRunConversationVisibility:
    def test_someone_who_sees_every_run_can_read_a_runs_conversation(self, user, data_set):
        conversation = _run_conversation(data_set)
        _see_every_run_in(user, data_set)

        response = client_for(user).get(reverse("conversation-details", kwargs={"conversation_id": conversation.id}))

        assert response.status_code == status.HTTP_200_OK
        assert response.data["id"] == conversation.id

    def test_they_can_download_the_files_of_a_run(self, user, data_set):
        conversation = _run_conversation(data_set)
        handbook = ConversationFile.objects.create(
            conversation=conversation, file=ContentFile(b"%PDF", name="handbook.pdf"), is_hidden=False
        )
        _see_every_run_in(user, data_set)

        response = client_for(user).get(
            reverse("conversation-file-download", kwargs={"conversation_id": conversation.id, "file_id": handbook.id})
        )

        assert response.status_code == status.HTTP_200_OK

    def test_a_global_grant_reaches_every_workspaces_runs(self, user, data_set):
        conversation = _run_conversation(data_set)
        grant(user, PERMISSIONS.AGENTIC_EXECUTION.VIEW_ALL)

        assert Conversation.objects.visible_to(user).filter(id=conversation.id).exists()

    def test_the_grant_stops_at_its_workspace(self, user, data_set):
        conversation = _run_conversation(baker.make(DataSet))
        _see_every_run_in(user, data_set)

        response = client_for(user).get(reverse("conversation-details", kwargs={"conversation_id": conversation.id}))

        assert response.status_code == status.HTTP_404_NOT_FOUND

    def test_it_does_not_open_other_peoples_chats(self, user, data_set):
        chat = baker.make(Conversation, agent=baker.make(Agent, dataset=data_set), data_set=data_set)
        _see_every_run_in(user, data_set)

        assert not Conversation.objects.visible_to(user).filter(id=chat.id).exists()

    def test_it_does_not_open_always_on_agent_conversations(self, user, data_set):
        agent = baker.make(Agent, dataset=data_set)
        conversation = baker.make(Conversation, agent=agent, data_set=data_set)
        baker.make(AlwaysOnAgentInstance, agent=agent, conversation=conversation)
        _see_every_run_in(user, data_set)

        assert not Conversation.objects.visible_to(user).filter(id=conversation.id).exists()

    def test_reading_is_not_writing(self, user, data_set):
        conversation = _run_conversation(data_set)
        _see_every_run_in(user, data_set)

        response = client_for(user).post(
            reverse("conversation-details", kwargs={"conversation_id": conversation.id}),
            {"question_message": "hello", "data_set_id": data_set.id},
            format="json",
        )

        assert response.status_code == status.HTTP_403_FORBIDDEN

    def test_run_conversations_stay_out_of_their_chat_list(self, user, data_set):
        conversation = _run_conversation(data_set)
        _see_every_run_in(user, data_set)

        response = client_for(user).get(reverse("conversation-list"))

        assert response.status_code == status.HTTP_200_OK
        assert conversation.id not in [row["id"] for row in response.data["results"]]

    def test_uploading_stays_with_the_owner(self, user, data_set):
        conversation = _run_conversation(data_set)
        _see_every_run_in(user, data_set)

        response = client_for(user).post(reverse("conversation-upload", kwargs={"conversation_id": conversation.id}))

        assert response.status_code == status.HTTP_403_FORBIDDEN

    def test_not_even_the_runs_owner_can_upload_into_its_conversation(self, user, data_set):
        conversation = _run_conversation(data_set, user=user)
        assign_role(user, data_set, make_role("Chat", PERMISSIONS.CONVERSATION.CONVERSE))

        response = client_for(user).post(reverse("conversation-upload", kwargs={"conversation_id": conversation.id}))

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert response.data == {"detail": "Conversation locked."}

    @patch("utils.views.task_status.AsyncResult")
    def test_they_can_follow_a_task_on_the_runs_conversation(self, mock_async_result, user, data_set):
        conversation = _run_conversation(data_set)
        _see_every_run_in(user, data_set)
        mock_async_result.return_value = MagicMock(
            status=TaskStatus.SUCCESS,
            result={"task_type": "message_push", "status": TaskStatus.SUCCESS, "conversation_id": conversation.id},
        )

        response = client_for(user).get(reverse("message-push-status", kwargs={"task_id": "fake-task-id"}))

        assert response.status_code == status.HTTP_200_OK

    def test_a_conversation_is_checked_against_its_own_run_only(self, user, data_set):
        _see_every_run_in(user, data_set)

        sql = str(Conversation.objects.visible_to(user).query)

        assert '"conversation_id" = ("agent_conversation"."id")' in sql

    def test_the_chat_list_does_not_check_who_sees_the_runs(self, user, data_set):
        _see_every_run_in(user, data_set)

        with CaptureQueriesContext(connection) as queries:
            client_for(user).get(reverse("conversation-list"))

        listed = [query["sql"] for query in queries if 'FROM "agent_conversation"' in query["sql"]]
        assert listed
        assert not any(PERMISSIONS.AGENTIC_EXECUTION.VIEW_ALL.split(".")[1] in sql for sql in listed)
