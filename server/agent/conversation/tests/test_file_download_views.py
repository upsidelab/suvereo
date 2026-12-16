import pytest
from django.core.files.base import ContentFile
from django.urls import reverse
from model_bakery import baker
from rest_framework import status
from rest_framework.test import APIClient

from account.authorization import PERMISSIONS
from account.models import User
from account.tests.helpers import grant
from agent.models import Conversation
from agent.models.conversation import ConversationFile

pytestmark = pytest.mark.django_db


def _file(conversation: Conversation, name: str = "sales.csv", is_hidden: bool = False) -> ConversationFile:
    return ConversationFile.objects.create(
        conversation=conversation,
        file=ContentFile(b"month,total\n", name=name),
        file_category=ConversationFile.FileCategory.FILE,
        content_type="text/csv",
        is_hidden=is_hidden,
    )


def _url(conversation: Conversation, conversation_file: ConversationFile) -> str:
    return reverse(
        "conversation-file-download", kwargs={"conversation_id": conversation.id, "file_id": conversation_file.id}
    )


class TestConversationFileDownloadView:
    def test_the_owner_downloads_the_file(self, api_client, conversation):
        response = api_client.get(_url(conversation, _file(conversation)))

        assert response.status_code == status.HTTP_200_OK
        assert b"".join(response.streaming_content) == b"month,total\n"
        assert response["Content-Type"] == "text/csv"
        assert response["Content-Disposition"] == 'attachment; filename="sales.csv"'
        assert response["Cache-Control"] == "private, max-age=86400"

    def test_unauthenticated_returns_401(self, conversation):
        response = APIClient().get(_url(conversation, _file(conversation)))

        assert response.status_code == status.HTTP_401_UNAUTHORIZED

    def test_someone_elses_conversation_is_not_found(self, api_client, data_set):
        conversation = baker.make(Conversation, user=baker.make(User), data_set=data_set)

        response = api_client.get(_url(conversation, _file(conversation)))

        assert response.status_code == status.HTTP_404_NOT_FOUND

    def test_a_view_all_holder_downloads_from_someone_elses_conversation(self, api_client, user, data_set):
        conversation = baker.make(Conversation, user=baker.make(User), data_set=data_set)
        grant(user, PERMISSIONS.CONVERSATION.VIEW_ALL)

        response = api_client.get(_url(conversation, _file(conversation)))

        assert response.status_code == status.HTTP_200_OK

    def test_a_file_not_sent_yet_is_not_found(self, api_client, conversation):
        response = api_client.get(_url(conversation, _file(conversation, is_hidden=True)))

        assert response.status_code == status.HTTP_404_NOT_FOUND

    def test_a_file_of_another_conversation_is_not_found(self, api_client, user, conversation, data_set):
        other = baker.make(Conversation, user=user, data_set=data_set)

        response = api_client.get(_url(conversation, _file(other)))

        assert response.status_code == status.HTTP_404_NOT_FOUND
