from django.db import transaction
from suvereo_common.sandbox import SandboxUnavailable

from agent.models import Conversation
from agent.sandbox.services import SandboxService
from agent.services import ConversationDeletionService
from catalog.models import DataSet


class DataSetDeletionService:
    @staticmethod
    def delete(data_set: DataSet) -> None:
        with transaction.atomic():
            if SandboxService().release_sessions(data_set.sandbox_sessions.select_for_update()):
                raise SandboxUnavailable("Some of the data set's sandboxes couldn't be destroyed; try again.")
            ConversationDeletionService.delete(Conversation.all_objects.filter(data_set=data_set))
            data_set.delete()
