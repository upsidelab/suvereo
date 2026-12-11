import logging
import os

from django.core.files.base import ContentFile
from django.db import transaction
from suvereo_common.services.file import NotSupportedFileTypeException

from agent.conversation.services.conversation_file_message_service import ConversationFileMessageService
from agent.conversation.services.file_parsing_service import FileParsingService
from agent.core.callbacks.base_websocket_handler import BaseWebSocketHandler
from agent.models.agent import Agent
from agent.models.conversation import Conversation, ConversationFile
from pecl import settings

logger = logging.getLogger(__name__)


class UnsupportedFileTypeError(Exception):
    def __init__(self, ext: str, supported: list[str]):
        self.ext = ext
        self.supported = supported
        super().__init__(f"File type '{ext}' is not supported. Supported: {', '.join(supported)}.")


class FileUploadNotSupportedError(Exception):
    pass


class ConversationFileAttachService:
    def validate(self, agent: Agent, filenames: list[str]) -> None:
        if not filenames:
            return
        if not agent.file_upload:
            raise FileUploadNotSupportedError()

        supported = [ext for extensions in settings.FILE_PARSER_CLASSES for ext in extensions]
        for filename in filenames:
            ext = os.path.splitext(filename)[1].lower()
            if ext not in supported:
                raise UnsupportedFileTypeError(ext, supported)

    def attach(
        self,
        conversation: Conversation,
        name: str,
        content: bytes,
        content_type: str,
        source: ConversationFile.Source = ConversationFile.Source.USER,
    ) -> ConversationFile:
        file_category = (
            ConversationFile.FileCategory.IMAGE
            if content_type.startswith("image/")
            else ConversationFile.FileCategory.FILE
        )
        django_file = ContentFile(content, name=name)
        llm_content = self._parse(django_file, content_type)
        with transaction.atomic():
            conversation_file = ConversationFile.objects.create(
                conversation=conversation,
                file=django_file,
                file_category=file_category,
                content_type=content_type,
                llm_content=llm_content,
                is_hidden=False,
                source=source,
            )
            if source == ConversationFile.Source.USER:
                ConversationFileMessageService.create_for_file(conversation_file)
        self._send_file_attached_event(conversation_file)
        return conversation_file

    @staticmethod
    def _send_file_attached_event(conversation_file: ConversationFile) -> None:
        file = {
            "id": conversation_file.pk,
            "filename": conversation_file.filename,
            "content_type": conversation_file.content_type,
            "source": conversation_file.source,
        }
        event = {"type": "chat_message", "event": "file_attached", "file": file}
        try:
            BaseWebSocketHandler(conversation_file.conversation_id).send_message(event)
        except Exception:
            logger.exception("Could not announce file %s", conversation_file.pk)

    @staticmethod
    def _parse(file: ContentFile, content_type: str) -> str:
        try:
            return FileParsingService(file, content_type).process() or ""
        except NotSupportedFileTypeException:
            return ""
