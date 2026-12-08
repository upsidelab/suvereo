from django.db import models
from django.utils import timezone

from agent.models.always_on_agent.event import AlwaysOnAgentEvent


class AlwaysOnAgentTurn(models.Model):
    class Status(models.TextChoices):
        IN_PROGRESS = "in_progress", "In Progress"
        FINISHED = "finished", "Finished"
        FAILED = "failed", "Failed"

    event = models.ForeignKey(AlwaysOnAgentEvent, on_delete=models.CASCADE, related_name="turns")
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.IN_PROGRESS)
    error = models.TextField(blank=True, default="")
    started_at = models.DateTimeField(auto_now_add=True)
    finished_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["id"]
        db_table_comment = "One attempt at processing an event. The messages it produced link back to it."

    def mark_finished(self) -> None:
        self.status = self.Status.FINISHED
        self.finished_at = timezone.now()
        self.save(update_fields=["status", "finished_at"])

    def mark_failed(self, error: str) -> None:
        self.status = self.Status.FAILED
        self.error = error
        self.finished_at = timezone.now()
        self.save(update_fields=["status", "error", "finished_at"])
