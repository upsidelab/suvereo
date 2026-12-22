from django.contrib.auth.base_user import AbstractBaseUser
from django.db import models
from django.db.models import Q
from django.utils import timezone

from account.authorization import PERMISSIONS, datasets_with_permission


class AgenticExecutionQuerySet(models.QuerySet):
    def visible_to(self, user: AbstractBaseUser) -> "AgenticExecutionQuerySet":
        return self.filter(
            Q(conversation__user=user)
            | Q(agent__dataset__in=datasets_with_permission(user, PERMISSIONS.AGENTIC_EXECUTION.VIEW_ALL))
        )


class AgenticExecution(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        IN_PROGRESS = "in_progress", "In Progress"
        FINISHED = "finished", "Finished"
        FAILED = "failed", "Failed"

    agent = models.ForeignKey(
        "agent.Agent",
        on_delete=models.PROTECT,
        related_name="executions",
        help_text="The configured agent this execution runs against.",
    )
    execution_key = models.CharField(
        max_length=128,
        default="",
        help_text="EXECUTION_KEY of the execution definition class used to run this record. Used to resolve the correct class at task time.",
    )
    conversation = models.OneToOneField(
        "agent.Conversation",
        on_delete=models.PROTECT,
        related_name="agentic_execution",
        help_text="Conversation created by the view before the execution task is enqueued.",
    )
    status = models.CharField(
        max_length=32,
        choices=Status.choices,
        default=Status.PENDING,
    )
    input = models.JSONField(
        help_text="Validated input payload matching the execution definition type's ExecutionInputType schema.",
    )
    result = models.JSONField(
        null=True,
        blank=True,
        help_text="Structured output from ExecutionResult.output — set when the execution finishes.",
    )
    failure_code = models.CharField(
        max_length=128,
        null=True,
        blank=True,
        help_text="Standardised short error code set when the execution fails.",
    )
    failure_explanation = models.TextField(
        null=True,
        blank=True,
        help_text="Human-readable explanation of what went wrong — set when the execution fails.",
    )
    celery_task_id = models.CharField(
        max_length=255,
        null=True,
        blank=True,
        help_text="ID of the Celery task running this execution.",
    )
    started_at = models.DateTimeField(auto_now_add=True)
    finished_at = models.DateTimeField(null=True, blank=True)

    objects = AgenticExecutionQuerySet.as_manager()

    class Meta:
        ordering = ["-started_at"]
        db_table_comment = (
            "Autonomous, programmatic LLM-driven batch jobs. Each record tracks the full "
            "lifecycle of an agentic execution: input, status, result, and timing."
        )

    @property
    def duration_seconds(self) -> float | None:
        if self.finished_at is None:
            return None
        return (self.finished_at - self.started_at).total_seconds()

    def mark_in_progress(self) -> None:
        self.status = self.Status.IN_PROGRESS
        self.save(update_fields=["status"])

    def mark_finished(self, result: dict) -> None:
        self.status = self.Status.FINISHED
        self.result = result
        self.finished_at = timezone.now()
        self.save(update_fields=["status", "result", "finished_at"])

    def mark_failed(self, failure_code: str, failure_explanation: str) -> None:
        self.status = self.Status.FAILED
        self.failure_code = failure_code
        self.failure_explanation = failure_explanation
        self.finished_at = timezone.now()
        self.save(update_fields=["status", "failure_code", "failure_explanation", "finished_at"])
