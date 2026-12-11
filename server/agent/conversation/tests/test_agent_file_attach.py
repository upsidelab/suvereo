from unittest.mock import AsyncMock, patch

import pytest
from django.core.files.base import ContentFile
from langchain_core.messages import AIMessage, HumanMessage
from model_bakery import baker

from agent.conversation.manager import ConversationManager
from agent.conversation.serializers import MessagesSerializer
from agent.core.memory import PersistentChatHistory
from agent.core.repositories import DjangoConversationRepository
from agent.evaluation.repositories.eval_repositories import EvalConversationRepository
from agent.models.conversation import Conversation, ConversationFile

pytestmark = pytest.mark.django_db

XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


@pytest.fixture(autouse=True)
def channel_layer():
    with patch("agent.core.callbacks.base_websocket_handler.get_channel_layer") as get_channel_layer:
        get_channel_layer.return_value.group_send = AsyncMock()
        yield get_channel_layer.return_value


def _attach(conversation: Conversation, name: str, content: bytes, content_type: str) -> ConversationFile:
    return DjangoConversationRepository(Conversation).attach_file(conversation.id, name, content, content_type)


def _record_turn(conversation: Conversation, question: str, answer: str) -> None:
    history = PersistentChatHistory(DjangoConversationRepository(Conversation), conversation.id)
    history.add_messages([HumanMessage(question), AIMessage(answer)])


class TestAgentFileAttach:
    def test_attaches_the_file_to_the_conversation(self, conversation):
        stored = _attach(conversation, "notes.txt", b"total: 10", "text/plain")

        assert stored.conversation == conversation
        assert stored.file.read() == b"total: 10"
        assert stored.llm_content == "total: 10"

    @pytest.mark.parametrize(("name", "content_type"), [("report.xlsx", XLSX), ("sales.csv", "text/csv")])
    def test_stores_a_file_with_no_parser_with_empty_content(self, conversation, name, content_type):
        stored = _attach(conversation, name, b"PK\x03\x04", content_type)

        assert stored.file_category == ConversationFile.FileCategory.FILE
        assert stored.llm_content == ""

    def test_attaches_to_a_temporary_conversation(self):
        conversation = baker.make(Conversation, is_temporary=True)

        repository = EvalConversationRepository(Conversation)

        assert repository.attach_file(conversation.id, "notes.txt", b"x", "text/plain").conversation == conversation

    def test_a_file_saved_again_keeps_its_name(self, conversation):
        first = _attach(conversation, "report.csv", b"a", "text/csv")
        second = _attach(conversation, "report.csv", b"b", "text/csv")

        assert (first.filename, second.filename) == ("report.csv", "report.csv")
        assert (first.file.read(), second.file.read()) == (b"a", b"b")

    def test_files_with_no_content_are_not_sent_to_the_model(self, conversation):
        text = _attach(conversation, "notes.txt", b"total: 10", "text/plain")
        sheet = _attach(conversation, "report.xlsx", b"PK", XLSX)

        files = DjangoConversationRepository(Conversation).get_file_objects(conversation.id, [text.id, sheet.id])

        assert [file.id for file in files] == [text.id]

    def test_the_files_message_follows_the_turn_that_created_it(self, conversation):
        stored = _attach(conversation, "summary.txt", b"total: 10", "text/plain")
        assert not conversation.messages.exists()

        _record_turn(conversation, "make a summary", "Done.")

        texts = list(conversation.messages.order_by("id").values_list("text", flat=True))
        assert texts == ["make a summary", "Done.", f"The agent created summary.txt with id: {stored.id}"]

    def test_a_file_with_a_long_extension_is_recorded_without_a_type(self, conversation):
        name = f"report.{'x' * 60}"
        stored = _attach(conversation, name, b"a", "text/plain")

        _record_turn(conversation, "make a report", "Done.")

        message = conversation.messages.get(file=stored)
        assert (message.file_name, message.file_type) == (name, "")

    def test_a_failed_turn_still_records_the_file(self, conversation):
        conversation.messages.create(type="human", text="make a summary")
        stored = _attach(conversation, "summary.txt", b"total: 10", "text/plain")

        ConversationManager().record_error(
            conversation.id, conversation.user_id, conversation.data_set_id, ValueError()
        )

        file_message = conversation.messages.order_by("id").last()
        assert (file_message.file, file_message.answer_failed) == (stored, True)

    def test_the_file_is_marked_as_the_agents_and_linked_from_the_history(self, conversation):
        stored = _attach(conversation, "summary.txt", b"total: 10", "text/plain")
        _record_turn(conversation, "make a summary", "Done.")
        _record_turn(conversation, "thanks", "You're welcome.")

        message = conversation.messages.get(file=stored)
        assert stored.source == ConversationFile.Source.AGENT
        assert MessagesSerializer(message).data["file_id"] == stored.id
        assert MessagesSerializer(message).data["file_source"] == "agent"

    def test_the_conversation_is_told_about_the_new_file(self, conversation, channel_layer):
        stored = _attach(conversation, "summary.txt", b"total: 10", "text/plain")

        group, event = channel_layer.group_send.call_args.args
        assert group == f"conversation_{conversation.id}"
        assert event == {
            "type": "chat_message",
            "event": "file_attached",
            "file": {"id": stored.id, "filename": "summary.txt", "content_type": "text/plain", "source": "agent"},
        }

    def test_a_failed_announcement_still_attaches_the_file(self, conversation, channel_layer):
        channel_layer.group_send.side_effect = ConnectionError("redis down")

        stored = _attach(conversation, "summary.txt", b"total: 10", "text/plain")

        assert ConversationFile.objects.filter(pk=stored.pk).exists()


class TestUploadedFiles:
    def _upload(self, conversation: Conversation, name: str, is_hidden: bool = False) -> ConversationFile:
        return ConversationFile.objects.create(
            conversation=conversation,
            file=ContentFile(b"month,total\n", name=name),
            file_category=ConversationFile.FileCategory.FILE,
            is_hidden=is_hidden,
        )

    def test_lists_only_the_files_the_user_sent(self, conversation):
        sent = self._upload(conversation, "sales.csv")
        self._upload(conversation, "draft.csv", is_hidden=True)
        _attach(conversation, "summary.txt", b"total: 10", "text/plain")

        uploaded = DjangoConversationRepository(Conversation).list_uploaded_files(conversation.id)

        assert uploaded == {sent.id: "sales.csv"}

    def test_reads_a_files_content(self, conversation):
        sent = self._upload(conversation, "sales.csv")

        assert DjangoConversationRepository(Conversation).read_file(conversation.id, sent.id) == b"month,total\n"
