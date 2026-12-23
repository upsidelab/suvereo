from datetime import timedelta
from importlib import import_module

import pytest
from django.apps import apps
from django.core.files.base import ContentFile
from django.db import connection
from django.test.utils import CaptureQueriesContext
from django.urls import reverse
from django.utils import timezone
from model_bakery import baker

from agent.conversation.services import ConversationFileMessageService
from agent.conversation.tasks import clean_uploaded_files
from agent.models import Message
from agent.models.conversation import Conversation, ConversationFile

pytestmark = pytest.mark.django_db

migration = import_module("agent.migrations.0048_fill_message_file_source")


def _send(conversation: Conversation, name: str, source: ConversationFile.Source) -> Message:
    conversation_file = ConversationFile.objects.create(
        conversation=conversation, file=ContentFile(b"total: 10", name=name), source=source, is_hidden=False
    )
    return ConversationFileMessageService.create_for_file(conversation_file)


def _clean_up_every_file() -> None:
    ConversationFile.objects.update(created_at=timezone.now() - timedelta(days=30))
    clean_uploaded_files()


def _history(api_client, conversation: Conversation) -> list[dict]:
    url = reverse("conversation-details", kwargs={"conversation_id": conversation.id})
    return api_client.get(url).data["history"]


class TestFileSourceInTheHistory:
    @pytest.mark.parametrize("source", ConversationFile.Source.values)
    def test_it_outlives_the_file(self, api_client, conversation, source):
        _send(conversation, "report.txt", source)
        _clean_up_every_file()

        [message] = _history(api_client, conversation)

        assert (message["file_id"], message["file_source"]) == (None, source)

    def test_a_message_without_a_file_has_none(self, api_client, conversation):
        conversation.messages.create(type=Message.MessageType.HUMAN, text="hello")

        [message] = _history(api_client, conversation)

        assert message["file_source"] is None

    def test_the_history_does_not_read_the_files(self, api_client, conversation):
        _send(conversation, "report.txt", ConversationFile.Source.AGENT)

        with CaptureQueriesContext(connection) as queries:
            _history(api_client, conversation)

        assert not any("agent_conversationfile" in query["sql"] for query in queries)


class TestFillFileSource:
    @pytest.mark.parametrize("source", ConversationFile.Source.values)
    @pytest.mark.parametrize("is_cleaned_up", [True, False])
    def test_it_is_recovered_with_or_without_the_file(self, conversation, source, is_cleaned_up):
        message = _send(conversation, "The agent created this.txt", source)
        Message.objects.update(file_source=None)
        if is_cleaned_up:
            _clean_up_every_file()

        migration.fill_file_source(apps, None)

        message.refresh_from_db()
        assert message.file_source == source

    def test_other_messages_stay_without_one(self, conversation):
        message = baker.make(Message, conversation=conversation, type="ai", text="The agent created a plan")

        migration.fill_file_source(apps, None)

        message.refresh_from_db()
        assert message.file_source is None
