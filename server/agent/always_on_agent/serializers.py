from drf_yasg.utils import swagger_serializer_method
from rest_framework import serializers

from agent.always_on_agent.services import AlwaysOnAgentService
from agent.models import AlwaysOnAgentEvent, AlwaysOnAgentInstance

PRIORITY_BY_NAME = {choice.name.lower(): choice.value for choice in AlwaysOnAgentEvent.Priority}
NAME_BY_PRIORITY = {value: name for name, value in PRIORITY_BY_NAME.items()}


class PriorityNameField(serializers.ChoiceField):
    def __init__(self, **kwargs: object) -> None:
        super().__init__(choices=list(PRIORITY_BY_NAME), **kwargs)

    def to_representation(self, value: int) -> str:
        return NAME_BY_PRIORITY[value]

    def to_internal_value(self, data: object) -> int:
        return PRIORITY_BY_NAME[super().to_internal_value(data)]


class EventTypeSerializer(serializers.Serializer):
    type = serializers.CharField()
    input_schema = serializers.DictField()
    default_priority = serializers.ChoiceField(choices=list(PRIORITY_BY_NAME))
    turn_mode = serializers.CharField()


class AlwaysOnAgentDefinitionSerializer(serializers.Serializer):
    key = serializers.CharField()
    name = serializers.CharField()
    description = serializers.CharField(allow_null=True)
    event_types = EventTypeSerializer(many=True)


class AlwaysOnAgentInstanceSerializer(serializers.ModelSerializer):
    owner = serializers.IntegerField(source="conversation.user_id", read_only=True)

    class Meta:
        model = AlwaysOnAgentInstance
        fields = ["id", "agent", "always_on_agent_key", "owner", "conversation", "status", "paused_by", "created_at"]
        read_only_fields = fields


class AlwaysOnAgentInstanceDetailSerializer(AlwaysOnAgentInstanceSerializer):
    event_types = serializers.SerializerMethodField()

    class Meta(AlwaysOnAgentInstanceSerializer.Meta):
        fields = [*AlwaysOnAgentInstanceSerializer.Meta.fields, "event_types"]
        read_only_fields = fields

    @swagger_serializer_method(serializer_or_field=EventTypeSerializer(many=True))
    def get_event_types(self, instance: AlwaysOnAgentInstance) -> list[dict]:
        return AlwaysOnAgentService().get_event_types(instance)


class StartInstanceSerializer(serializers.Serializer):
    always_on_agent_key = serializers.CharField(max_length=255)


class PostEventSerializer(serializers.Serializer):
    type = serializers.CharField(max_length=255)
    input = serializers.DictField(default=dict)
    priority = PriorityNameField(required=False)


class AlwaysOnAgentEventSerializer(serializers.ModelSerializer):
    priority = PriorityNameField(read_only=True)

    class Meta:
        model = AlwaysOnAgentEvent
        fields = ["id", "instance", "type", "input", "priority", "status", "attempts", "created_at"]
        read_only_fields = fields
