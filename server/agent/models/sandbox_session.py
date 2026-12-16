from django.db import models

from catalog.models import DataSet


class SandboxSession(models.Model):
    class Reset(models.TextChoices):
        WORKSPACE_RESTORED = "workspace_restored"
        WORKSPACE_CLEARED = "workspace_cleared"

    data_set = models.ForeignKey(DataSet, on_delete=models.CASCADE, related_name="sandbox_sessions")
    scope = models.CharField(max_length=255, db_comment="Who the sandbox belongs to, e.g. conversation:<id>.")
    provider = models.CharField(max_length=255, blank=True, default="", db_comment="NAME of the provider running it.")
    sandbox_ref = models.CharField(
        max_length=255, blank=True, default="", db_comment="The provider's reference; empty when no sandbox runs."
    )
    image = models.CharField(max_length=255, blank=True, default="")
    started_at = models.DateTimeField(null=True, blank=True)
    last_used_at = models.DateTimeField(null=True, blank=True)
    snapshot = models.FileField(
        upload_to="sandbox_snapshots/", blank=True, db_comment="The saved workspace, when the data set keeps it."
    )
    unreported_reset = models.CharField(
        max_length=32,
        choices=Reset.choices,
        blank=True,
        default="",
        db_comment="A restart of the sandbox that the next shell or Python call reports.",
    )

    class Meta:
        db_table_comment = "The sandbox each scope uses, so callers with the same scope share one."
        constraints = [models.UniqueConstraint(fields=["data_set", "scope"], name="unique_sandbox_session_scope")]
        indexes = [models.Index(fields=["scope"], name="sandbox_session_scope_idx")]
