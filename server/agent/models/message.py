from django.core.exceptions import ValidationError
from django.db import models

from agent.models.conversation import Conversation, ConversationFile


class MessageQuerySet(models.QuerySet):
    def readable(self) -> "MessageQuerySet":
        return self.exclude(type=Message.MessageType.FUNCTION).exclude(
            type=Message.MessageType.INTERMEDIATE_STEP, text=""
        )


class Message(models.Model):
    class MessageType(models.TextChoices):
        FUNCTION = "function"
        HUMAN = "human"
        AI = "ai"
        NOTICE = "notice"
        INTERMEDIATE_STEP = "intermediate_step"
        FILE = "file"
        EVENT = "event"

    conversation = models.ForeignKey(Conversation, related_name="messages", on_delete=models.PROTECT)
    created_at = models.DateTimeField(auto_now_add=True)
    text = models.TextField()
    type = models.CharField(max_length=50, choices=MessageType.choices)

    rating = models.IntegerField(null=True)
    feedback = models.TextField(null=True)

    turn = models.ForeignKey(
        "agent.AlwaysOnAgentTurn", null=True, blank=True, on_delete=models.SET_NULL, related_name="messages"
    )

    answer_failed = models.BooleanField(default=False)
    function_name = models.CharField(max_length=50, blank=True, null=True)
    tool_call_id = models.CharField(max_length=255, blank=True, null=True)
    tool_call_args = models.JSONField(blank=True, null=True)
    file_name = models.CharField(max_length=256, blank=True, null=True)
    file_type = models.CharField(max_length=50, blank=True, null=True)
    file = models.ForeignKey(
        ConversationFile, null=True, blank=True, on_delete=models.SET_NULL, related_name="messages"
    )
    file_source = models.CharField(
        choices=ConversationFile.Source.choices,
        max_length=16,
        blank=True,
        null=True,
        db_comment="Who sent the file: the user or the agent. Kept when the file itself is deleted.",
    )

    objects = MessageQuerySet.as_manager()

    @property
    def langchain_type(self) -> str:
        langchain_type_mapping = {
            self.MessageType.FUNCTION: "tool",
            self.MessageType.FILE: "human",
            self.MessageType.EVENT: "human",
            self.MessageType.INTERMEDIATE_STEP: "ai",
            self.MessageType.HUMAN: "human",
            self.MessageType.AI: "ai",
            self.MessageType.NOTICE: "ai",
        }
        return langchain_type_mapping[self.type]

    def clean(self) -> None:
        errors = {}

        if self.type == self.MessageType.FILE:
            if not self.file_name:
                errors["file_name"] = f"This field is required for {self.MessageType.FILE}."
            if not self.file_type:
                errors["file_type"] = f"This field is required for {self.MessageType.FILE}."
        if errors:
            raise ValidationError(errors)

    class Meta:
        db_table_comment = (
            "A message sent during a conversation. Role describes category of a message, it may be "
            "a question asked by a user, agent's answer, or system message."
        )
        # The conversation list sorts by each conversation's latest message.
        indexes = [models.Index(fields=["conversation", "-created_at"], name="message_conversation_latest")]
