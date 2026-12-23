import os
from datetime import datetime

from agent.models.conversation import ConversationFile
from agent.models.message import Message

ACTION_BY_SOURCE = {ConversationFile.Source.USER: "Uploaded", ConversationFile.Source.AGENT: "The agent created"}


class ConversationFileMessageService:
    @staticmethod
    def create_for_file(conversation_file: ConversationFile, answer_failed: bool = False) -> Message:
        file_name = conversation_file.filename
        name, extension = os.path.splitext(file_name)
        if len(extension) - 1 > Message._meta.get_field("file_type").max_length:
            name, extension = file_name, ""
        return Message.objects.create(
            conversation_id=conversation_file.conversation_id,
            created_at=datetime.now(),
            type=Message.MessageType.FILE,
            file_name=name,
            file_type=extension.lstrip("."),
            file=conversation_file,
            file_source=conversation_file.source,
            answer_failed=answer_failed,
            text=f"{ACTION_BY_SOURCE[conversation_file.source]} {file_name} with id: {conversation_file.pk}",
        )

    @classmethod
    def create_for_new_agent_files(cls, conversation_id: int, answer_failed: bool = False) -> None:
        files = ConversationFile.objects.filter(
            conversation_id=conversation_id, source=ConversationFile.Source.AGENT, messages__isnull=True
        ).defer("llm_content")
        for conversation_file in files.order_by("pk"):
            cls.create_for_file(conversation_file, answer_failed)
