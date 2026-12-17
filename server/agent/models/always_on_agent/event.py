from django.conf import settings
from django.db import models

from agent.models.always_on_agent.instance import AlwaysOnAgentInstance


class AlwaysOnAgentEvent(models.Model):
    class Priority(models.IntegerChoices):
        LOW = 0, "Low"
        NORMAL = 1, "Normal"
        HIGH = 2, "High"

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        IN_PROGRESS = "in_progress", "In Progress"
        FINISHED = "finished", "Finished"
        FAILED = "failed", "Failed"

    instance = models.ForeignKey(AlwaysOnAgentInstance, on_delete=models.CASCADE, related_name="events")
    type = models.CharField(max_length=255)
    input = models.JSONField(default=dict)
    priority = models.IntegerField(choices=Priority.choices, default=Priority.NORMAL)
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.PENDING)
    attempts = models.PositiveIntegerField(default=0)
    pushed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    finished_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        indexes = [
            models.Index(fields=["instance", "status", "-priority", "id"]),
            models.Index(fields=["instance", "finished_at", "id"], name="alwayson_event_finished_idx"),
        ]
        db_table_comment = "An entry in the inbox of an always-on instance. Each event is handled by one turn."
