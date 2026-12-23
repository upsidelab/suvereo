import json
from copy import deepcopy
from functools import cached_property

from drf_yasg.utils import swagger_serializer_method
from pydantic import ValidationError as PydanticValidationError
from rest_framework import serializers

from agent.agentic_execution.registry import AgenticExecutionDefinitionRegistry
from agent.agentic_execution.secret_input import has_secret
from agent.conversation.serializers import ConversationFileSerializer
from agent.models.agentic_execution import AgenticExecution
from agent.models.conversation import Conversation
from agent.models.message import Message

_BASE_FIELDS = [
    "id",
    "dataset_id",
    "agent",
    "execution_key",
    "execution_name",
    "conversation",
    "status",
    "input",
    "result",
    "failure_code",
    "failure_explanation",
    "celery_task_id",
    "started_at",
    "finished_at",
    "duration_seconds",
    "user_email",
    "user_first_name",
    "user_last_name",
    "origin",
]


class AgenticExecutionSerializer(serializers.ModelSerializer):
    dataset_id = serializers.IntegerField(source="conversation.data_set_id", read_only=True)
    duration_seconds = serializers.FloatField(read_only=True)
    user_email = serializers.EmailField(source="conversation.user.email", read_only=True)
    user_first_name = serializers.CharField(source="conversation.user.first_name", read_only=True)
    user_last_name = serializers.CharField(source="conversation.user.last_name", read_only=True)
    origin = serializers.ChoiceField(source="conversation.origin", choices=Conversation.Origin.choices, read_only=True)
    execution_name = serializers.SerializerMethodField()

    class Meta:
        model = AgenticExecution
        fields = _BASE_FIELDS
        read_only_fields = _BASE_FIELDS

    def get_execution_name(self, obj: AgenticExecution) -> str:
        return self._execution_names.get(obj.execution_key, obj.execution_key)

    # A list reuses one child serializer for every row, so the registry is read once.
    @cached_property
    def _execution_names(self) -> dict[str, str]:
        return AgenticExecutionDefinitionRegistry().names_by_key()


class AgenticExecutionStepSerializer(serializers.ModelSerializer):
    tool_name = serializers.CharField(source="function_name")

    class Meta:
        model = Message
        fields = ["tool_name", "text", "created_at"]


class AgenticExecutionDetailSerializer(AgenticExecutionSerializer):
    files = serializers.SerializerMethodField()
    steps = serializers.SerializerMethodField()
    has_conversation_messages = serializers.SerializerMethodField()

    class Meta(AgenticExecutionSerializer.Meta):
        fields = _BASE_FIELDS + ["files", "steps", "has_conversation_messages"]
        read_only_fields = fields

    def get_files(self, obj: AgenticExecution) -> list[dict]:
        return ConversationFileSerializer(obj.conversation.files.filter(is_hidden=False), many=True).data

    @swagger_serializer_method(serializer_or_field=AgenticExecutionStepSerializer(many=True))
    def get_steps(self, obj: AgenticExecution) -> list[dict]:
        tool_calls = (
            obj.conversation.messages.filter(type=Message.MessageType.INTERMEDIATE_STEP)
            .defer("tool_call_args")
            .order_by("id")
        )
        return AgenticExecutionStepSerializer(tool_calls, many=True).data

    def get_has_conversation_messages(self, obj: AgenticExecution) -> bool:
        return obj.conversation.messages.readable().exists()


class AgenticExecutionDefinitionSerializer(serializers.Serializer):
    key = serializers.CharField()
    name = serializers.CharField()
    description = serializers.CharField(allow_null=True)
    input_schema = serializers.DictField()


class StartAgenticExecutionSerializer(serializers.Serializer):
    execution_key = serializers.CharField()
    input = serializers.DictField(default=dict)

    def to_internal_value(self, data: dict) -> dict:
        # When the request is multipart/form-data, `input` arrives as a JSON-encoded string.
        # QueryDict must be collapsed to a plain dict so that DictField.get_value uses the
        # normal dict path rather than the HTML form-parsing path.
        if isinstance(data.get("input"), str):
            try:
                plain_data = data.dict() if hasattr(data, "dict") else dict(data)
                plain_data["input"] = json.loads(plain_data["input"])
                data = plain_data
            except json.JSONDecodeError as exc:
                raise serializers.ValidationError({"input": f"Invalid JSON: {exc}"}) from exc
        return super().to_internal_value(data)

    def validate_input(self, value: dict) -> dict:
        execution_cls = self.context["execution_cls"]
        try:
            validated = execution_cls.INPUT_TYPE(**deepcopy(value))
        except PydanticValidationError as exc:
            raise serializers.ValidationError(
                {".".join(str(loc) for loc in e["loc"]): e["msg"] for e in exc.errors()}
            ) from exc
        except Exception as exc:
            raise serializers.ValidationError(str(exc)) from exc
        # An input is stored, and shown to everyone who sees the run, as it was sent.
        if has_secret(validated):
            raise serializers.ValidationError("This input has a secret, and runs can't keep secrets.")
        return value
