import pytest
from model_bakery import baker

from agent.core.repositories import DjangoConversationRepository
from agent.evaluation.repositories.eval_repositories import EvalConversationRepository
from agent.models.conversation import Conversation, ConversationFile

pytestmark = pytest.mark.django_db

XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


def _attach(conversation: Conversation, name: str, content: bytes, content_type: str) -> ConversationFile:
    return DjangoConversationRepository(Conversation).attach_file(conversation.id, name, content, content_type)


class TestAgentFileAttach:
    def test_attaches_the_file_to_the_conversation(self, conversation):
        stored = _attach(conversation, "notes.txt", b"total: 10", "text/plain")

        assert stored.conversation == conversation
        assert stored.file.read() == b"total: 10"
        assert stored.llm_content == "total: 10"
        assert conversation.messages.count() == 1

    @pytest.mark.parametrize(("name", "content_type"), [("report.xlsx", XLSX), ("sales.csv", "text/csv")])
    def test_stores_a_file_with_no_parser_with_empty_content(self, conversation, name, content_type):
        stored = _attach(conversation, name, b"PK\x03\x04", content_type)

        assert stored.file_category == ConversationFile.FileCategory.FILE
        assert stored.llm_content == ""

    def test_attaches_to_a_temporary_conversation(self):
        conversation = baker.make(Conversation, is_temporary=True)

        repository = EvalConversationRepository(Conversation)

        assert repository.attach_file(conversation.id, "notes.txt", b"x", "text/plain").conversation == conversation

    def test_files_with_no_content_are_not_sent_to_the_model(self, conversation):
        text = _attach(conversation, "notes.txt", b"total: 10", "text/plain")
        sheet = _attach(conversation, "report.xlsx", b"PK", XLSX)

        files = DjangoConversationRepository(Conversation).get_file_objects(conversation.id, [text.id, sheet.id])

        assert [file.id for file in files] == [text.id]
