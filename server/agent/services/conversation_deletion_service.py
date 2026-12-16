from django.db import transaction
from django.db.models import QuerySet
from suvereo_common.sandbox import conversation_scope, execution_scope

from agent.models import AgenticExecution, AlwaysOnAgentInstance, Conversation, Message, SandboxSession
from agent.models.conversation import ConversationFile
from agent.sandbox.services import SandboxService


class ConversationDeletionService:
    @staticmethod
    def delete(conversations: QuerySet[Conversation]) -> None:
        ids = list(conversations.values_list("id", flat=True))
        files = [f.file for f in ConversationFile.objects.filter(conversation_id__in=ids)]
        execution_ids = AgenticExecution.objects.filter(conversation_id__in=ids).values_list("id", flat=True)
        scopes = [conversation_scope(pk) for pk in ids] + [execution_scope(pk) for pk in execution_ids]
        with transaction.atomic():
            sandbox_sessions = SandboxSession.objects.select_for_update().filter(scope__in=scopes)
            kept = SandboxService().release_sessions(sandbox_sessions)
            deleted_sessions = sandbox_sessions.exclude(pk__in=[session.pk for session in kept])
            files += [session.snapshot for session in deleted_sessions if session.snapshot]
            deleted_sessions.delete()
            ConversationFile.objects.filter(conversation_id__in=ids).delete()
            AgenticExecution.objects.filter(conversation_id__in=ids).delete()
            Conversation.all_objects.filter(id__in=ids).update(last_summarized_message=None)
            Message.objects.filter(conversation_id__in=ids).delete()
            AlwaysOnAgentInstance.objects.filter(conversation_id__in=ids).delete()
            Conversation.all_objects.filter(id__in=ids).delete()
            transaction.on_commit(lambda: [file.delete(save=False) for file in files])
