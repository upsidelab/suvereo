import posixpath
import uuid
from datetime import datetime

from django.contrib.auth import get_user_model
from django.contrib.auth.base_user import AbstractBaseUser
from django.db import models
from django.db.models import Exists, Max, OuterRef, Q, Subquery
from django.db.models.functions import Coalesce
from suvereo_common.structures import LLMFile

from account.authorization import PERMISSIONS, datasets_with_permission
from agent.models.agent import Agent
from agent.models.agentic_execution import AgenticExecution
from agent.models.always_on_agent.instance import AlwaysOnAgentInstance
from catalog.models import DataSet


def conversation_file_path(instance: "ConversationFile", filename: str) -> str:
    return f"conversations/{instance.conversation.id}/{uuid.uuid4().hex}/{filename}"


class ConversationQuerySet(models.QuerySet):
    def visible_to(self, user: AbstractBaseUser) -> "ConversationQuerySet":
        # A run's conversation holds its steps, so whoever may see the run may read it.
        visible_run = AgenticExecution.objects.visible_to(user).filter(conversation=OuterRef("pk"))
        return self.filter(self._own_or_granted(user) | Exists(visible_run))

    def interactive_visible_to(self, user: AbstractBaseUser) -> "ConversationQuerySet":
        return self.interactive().filter(self._own_or_granted(user))

    @staticmethod
    def _own_or_granted(user: AbstractBaseUser) -> Q:
        return Q(user=user) | Q(data_set__in=datasets_with_permission(user, PERMISSIONS.CONVERSATION.VIEW_ALL))

    # last_activity_at: the latest message, or the start when nothing was said; one lookup per row on
    # message_conversation_latest. Message is reached through the relation, since it imports this module.
    def with_last_activity(self) -> "ConversationQuerySet":
        message_model = self.model._meta.get_field("messages").related_model
        latest_message = (
            message_model.objects.filter(conversation=OuterRef("pk")).order_by("-created_at").values("created_at")[:1]
        )
        return self.annotate(last_activity_at=Coalesce(Subquery(latest_message), "started_at"))

    def with_origin(self, origin: str) -> "ConversationQuerySet":
        is_api = Conversation.Origin(origin) == Conversation.Origin.API
        return self.filter(user__is_service_account=is_api)

    # NOT EXISTS, not exclude(...__isnull=False): Postgres expects one row from that join and plans a slow list.
    def interactive(self) -> "ConversationQuerySet":
        return self.filter(
            ~Exists(AgenticExecution.objects.filter(conversation=OuterRef("pk"))),
            ~Exists(AlwaysOnAgentInstance.objects.filter(conversation=OuterRef("pk"))),
        )

    def last_activity(self) -> datetime | None:
        latest = self.aggregate(started=Max("started_at"), messaged=Max("messages__created_at"))
        return max((t for t in latest.values() if t is not None), default=None)


class ConversationManager(models.Manager.from_queryset(ConversationQuerySet)):
    def get_queryset(self) -> ConversationQuerySet:
        return super().get_queryset().filter(is_temporary=False)


class Conversation(models.Model):
    # Who started it, not how: a service account's work is "api", a person's is "panel" even through the API.
    class Origin(models.TextChoices):
        PANEL = "panel"
        API = "api"

    user = models.ForeignKey(get_user_model(), on_delete=models.PROTECT)
    started_at = models.DateTimeField(auto_now_add=True)
    data_set = models.ForeignKey(DataSet, on_delete=models.PROTECT, null=False)
    summary = models.CharField(null=True)
    conversation_summary = models.TextField(null=True, blank=True)
    last_summarized_message = models.ForeignKey(
        "agent.Message",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
    )
    agent = models.ForeignKey(Agent, on_delete=models.PROTECT, null=False)
    is_temporary = models.BooleanField(
        default=False, db_comment="Created for a short-lived purpose, e.g. an evaluation run; hidden and deleted after."
    )

    objects = ConversationManager()
    all_objects = ConversationQuerySet.as_manager()

    @property
    def origin(self) -> "Conversation.Origin":
        return self.Origin.API if self.user.is_service_account else self.Origin.PANEL

    @property
    def is_interactive(self) -> bool:
        return not (hasattr(self, "agentic_execution") or hasattr(self, "always_on_agent_instance"))

    class Meta:
        db_table_comment = (
            "A conversation is a collection of various messages exchanged during one session. Messages "
            "are mostly questions and answers and have different actors such as end user asking "
            "question and ECL agent answering those questions."
        )
        permissions = [("converse", "Can converse with agents")]


class ConversationFile(models.Model):
    class FileCategory(models.TextChoices):
        IMAGE = "image", "Image"
        FILE = "file", "File"

    class Source(models.TextChoices):
        USER = "user", "User"
        AGENT = "agent", "Agent"

    conversation = models.ForeignKey(Conversation, on_delete=models.PROTECT, related_name="files")
    file = models.FileField(upload_to=conversation_file_path, max_length=255)
    file_category = models.CharField(choices=FileCategory.choices, max_length=32)
    content_type = models.CharField(max_length=255, null=True)
    llm_content = models.TextField(blank=True)
    source = models.CharField(
        choices=Source.choices,
        max_length=16,
        default=Source.USER,
        db_comment="Who added the file: the user or the agent.",
    )

    is_hidden = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.file.name

    @property
    def filename(self) -> str:
        return posixpath.basename(self.file.name)

    def get_llm_file_object(self) -> LLMFile:
        return LLMFile(
            id=self.pk,
            content=self.llm_content,
            filename=self.filename.split(".")[0],
            content_type=self.content_type,
            file_category=self.file_category,
        )
