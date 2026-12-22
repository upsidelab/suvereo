import logging

from rest_framework import serializers

from agent.models import Agent, Conversation, Message
from agent.models.conversation import ConversationFile
from agent.serializers.configuration import AgentListSerializer

logger = logging.getLogger(__name__)


class AskQuestionSerializer(serializers.Serializer):
    data_set_id = serializers.IntegerField(
        required=False, allow_null=False, error_messages={"null": "Data Set ID cannot be blank"}
    )

    question_message = serializers.CharField(
        required=True, allow_blank=False, error_messages={"blank": "Query message cannot be blank."}
    )
    streaming = serializers.BooleanField(
        default=False,
        required=False,
    )
    file_ids = serializers.ListField(
        child=serializers.IntegerField(),
        required=False,
        allow_empty=True,
    )

    def validate(self, attrs: dict) -> dict:
        conversation_id = self.context.get("conversation_id")
        conversation = Conversation.objects.get(pk=conversation_id)
        if not conversation:
            raise serializers.ValidationError(
                {
                    "conversation_id": f"Conversation with the given ID ({conversation_id}) does not exist. Either skip this parameter (a new conversation will be created), or provide a valid ID of an existing conversation"
                }
            )
        if attrs.get("file_ids"):
            valid_file_ids = set(conversation.files.values_list("id", flat=True))
            invalid_ids = [file_id for file_id in attrs["file_ids"] if file_id not in valid_file_ids]
            if invalid_ids:
                raise serializers.ValidationError(
                    {"file_ids": f"The following file IDs do not belong to the conversation: {invalid_ids}"}
                )
        return attrs


class ConversationCreationSerializer(serializers.Serializer):
    agent_id = serializers.IntegerField(
        required=True,
        allow_null=False,
    )


class ConversationSerializer(serializers.ModelSerializer):
    agent = AgentListSerializer()
    user_email = serializers.EmailField(source="user.email", read_only=True)
    user_first_name = serializers.CharField(source="user.first_name", read_only=True)
    user_last_name = serializers.CharField(source="user.last_name", read_only=True)
    origin = serializers.ChoiceField(choices=Conversation.Origin.choices, read_only=True)
    last_activity_at = serializers.DateTimeField(read_only=True)  # annotated by ConversationListView

    class Meta:
        model = Conversation
        fields = [
            "id",
            "started_at",
            "last_activity_at",
            "summary",
            "agent",
            "user_email",
            "user_first_name",
            "user_last_name",
            "origin",
        ]


class ConversationAgentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Agent
        fields = ["id", "name", "dataset", "deleted_at"]


class MessageFeedbackSerializer(serializers.ModelSerializer):
    rating = serializers.IntegerField(min_value=1, max_value=5, required=True)
    feedback = serializers.CharField(
        required=True,
        allow_blank=False,
        error_messages={"blank": "Feedback cannot be blank.", "required": "Feedback is required."},
    )

    class Meta:
        model = Message
        fields = ["rating", "feedback"]


class MessagesSerializer(serializers.ModelSerializer):
    text = serializers.SerializerMethodField()
    file_source = serializers.CharField(source="file.source", default=None, read_only=True)

    class Meta:
        model = Message
        fields = ["id", "text", "type", "file_type", "file_name", "file_id", "file_source"]

    def get_text(self, obj: Message) -> str:
        if obj.type == Message.MessageType.FILE:
            return ""
        return obj.text


class ConversationContentSerializer(serializers.ModelSerializer):
    # This serializer returns conversation details extended with history.
    history = MessagesSerializer(many=True, source="messages")

    data_set_id = serializers.IntegerField(read_only=True)
    agent = AgentListSerializer()
    is_execution_conversation = serializers.SerializerMethodField()
    agentic_execution_id = serializers.SerializerMethodField()
    user_email = serializers.EmailField(source="user.email", read_only=True)
    user_first_name = serializers.CharField(source="user.first_name", read_only=True)
    user_last_name = serializers.CharField(source="user.last_name", read_only=True)
    origin = serializers.ChoiceField(choices=Conversation.Origin.choices, read_only=True)

    class Meta:
        model = Conversation
        fields = [
            "id",
            "data_set_id",
            "started_at",
            "summary",
            "history",
            "agent",
            "is_execution_conversation",
            "agentic_execution_id",
            "user_email",
            "user_first_name",
            "user_last_name",
            "origin",
        ]

    def get_is_execution_conversation(self, obj: Conversation) -> bool:
        return hasattr(obj, "agentic_execution")

    # Annotated by ConversationView, only when the caller may open the run.
    def get_agentic_execution_id(self, obj: Conversation) -> int | None:
        return getattr(obj, "visible_agentic_execution_id", None)


class ConversationFileSerializer(serializers.ModelSerializer):
    filename = serializers.CharField(read_only=True)
    file_url = serializers.SerializerMethodField()

    class Meta:
        model = ConversationFile
        fields = ["id", "filename", "file_url", "content_type", "source"]

    def get_file_url(self, obj: ConversationFile) -> str:
        return obj.file.url if obj.file else ""

    def create(self, validated_data: dict) -> ConversationFile:
        file_obj = validated_data["file"]
        validated_data["content_type"] = getattr(file_obj, "content_type", None)
        return super().create(validated_data)


class FileUploadTaskResponseSerializer(serializers.Serializer):
    task_id = serializers.CharField()


class SupportedFileTypesSerializer(serializers.Serializer):
    supported_extensions = serializers.ListField(child=serializers.CharField())
