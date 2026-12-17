from django.db.models import Count
from drf_yasg.utils import swagger_serializer_method
from rest_framework import serializers

from agent.always_on_agent.services import AlwaysOnAgentService
from agent.models import (
    AlwaysOnAgentEvent,
    AlwaysOnAgentInstance,
    AlwaysOnAgentInstanceOwner,
    AlwaysOnAgentTurn,
)

PRIORITY_BY_NAME = {choice.name.lower(): choice.value for choice in AlwaysOnAgentEvent.Priority}
NAME_BY_PRIORITY = {value: name for name, value in PRIORITY_BY_NAME.items()}


class PriorityNameField(serializers.ChoiceField):
    def __init__(self, **kwargs: object) -> None:
        super().__init__(choices=[(value, name) for name, value in PRIORITY_BY_NAME.items()], **kwargs)

    def to_representation(self, value: int) -> str:
        return NAME_BY_PRIORITY[value]

    def to_internal_value(self, data: object) -> int:
        if not isinstance(data, str) or data not in PRIORITY_BY_NAME:
            self.fail("invalid_choice", input=data)
        return PRIORITY_BY_NAME[data]


class EventTypeSerializer(serializers.Serializer):
    type = serializers.CharField()
    input_schema = serializers.DictField()
    default_priority = serializers.ChoiceField(choices=list(PRIORITY_BY_NAME))


class AlwaysOnAgentDefinitionSerializer(serializers.Serializer):
    key = serializers.CharField()
    name = serializers.CharField()
    description = serializers.CharField(allow_null=True)
    event_types = EventTypeSerializer(many=True)


class AlwaysOnAgentInstanceSerializer(serializers.ModelSerializer):
    created_by_user_email = serializers.CharField(source="created_by_user.email", read_only=True, default=None)
    accepted_event_types = serializers.SerializerMethodField()
    is_owner = serializers.SerializerMethodField()

    @swagger_serializer_method(serializer_or_field=serializers.BooleanField())
    def get_is_owner(self, instance: AlwaysOnAgentInstance) -> bool:
        if hasattr(instance, "is_owner"):
            return instance.is_owner
        request = self.context.get("request")
        return request is not None and instance.owners.filter(user=request.user).exists()

    @swagger_serializer_method(serializer_or_field=serializers.ListField(child=serializers.CharField()))
    def get_accepted_event_types(self, instance: AlwaysOnAgentInstance) -> list[str]:
        return AlwaysOnAgentService().get_accepted_event_types(instance)

    class Meta:
        model = AlwaysOnAgentInstance
        fields = [
            "id",
            "agent",
            "always_on_agent_key",
            "created_by_user",
            "created_by_user_email",
            "conversation",
            "status",
            "paused_by",
            "is_owner",
            "accepted_event_types",
            "created_at",
        ]
        read_only_fields = fields


class EventCountsSerializer(serializers.Serializer):
    pending = serializers.IntegerField()
    in_progress = serializers.IntegerField()
    finished = serializers.IntegerField()
    failed = serializers.IntegerField()


class AlwaysOnAgentInstanceDetailSerializer(AlwaysOnAgentInstanceSerializer):
    event_types = serializers.SerializerMethodField()
    event_counts = serializers.SerializerMethodField()

    class Meta(AlwaysOnAgentInstanceSerializer.Meta):
        fields = [*AlwaysOnAgentInstanceSerializer.Meta.fields, "event_types", "event_counts"]
        read_only_fields = fields

    @swagger_serializer_method(serializer_or_field=EventCountsSerializer())
    def get_event_counts(self, instance: AlwaysOnAgentInstance) -> dict[str, int]:
        counted = dict(instance.events.values_list("status").annotate(count=Count("id")))
        return {status: counted.get(status, 0) for status in AlwaysOnAgentEvent.Status.values}

    @swagger_serializer_method(serializer_or_field=EventTypeSerializer(many=True))
    def get_event_types(self, instance: AlwaysOnAgentInstance) -> list[dict]:
        return AlwaysOnAgentService().get_event_types(instance)


class StartInstanceSerializer(serializers.Serializer):
    always_on_agent_key = serializers.CharField(max_length=255)


class PostEventSerializer(serializers.Serializer):
    type = serializers.CharField(max_length=255)
    input = serializers.DictField(default=dict)
    priority = PriorityNameField(required=False)


class AlwaysOnAgentTurnSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    event = serializers.IntegerField(source="event_id")
    status = serializers.ChoiceField(choices=AlwaysOnAgentTurn.Status.choices)
    error = serializers.CharField()
    started_at = serializers.DateTimeField()
    finished_at = serializers.DateTimeField(allow_null=True)
    reply = serializers.CharField(allow_null=True)


class AlwaysOnAgentEventSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    instance = serializers.IntegerField(source="instance_id")
    type = serializers.CharField()
    input = serializers.JSONField()
    priority = PriorityNameField()
    status = serializers.ChoiceField(choices=AlwaysOnAgentEvent.Status.choices)
    attempts = serializers.IntegerField()
    pushed_by = serializers.IntegerField(source="pushed_by_id", allow_null=True)
    created_at = serializers.DateTimeField()
    finished_at = serializers.DateTimeField(allow_null=True)
    event_count_between_previous_of_type = serializers.IntegerField(allow_null=True, default=None)


class AddOwnerSerializer(serializers.Serializer):
    user = serializers.IntegerField()


class AlwaysOnAgentInstanceOwnerSerializer(serializers.ModelSerializer):
    user_email = serializers.CharField(source="user.email", read_only=True)
    is_service_account = serializers.BooleanField(source="user.is_service_account", read_only=True)

    class Meta:
        model = AlwaysOnAgentInstanceOwner
        fields = ["id", "user", "user_email", "is_service_account", "added_by", "created_at"]
        read_only_fields = fields
