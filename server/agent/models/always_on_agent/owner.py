from django.conf import settings
from django.db import models

from agent.models.always_on_agent.instance import AlwaysOnAgentInstance


class AlwaysOnAgentInstanceOwner(models.Model):
    instance = models.ForeignKey(AlwaysOnAgentInstance, on_delete=models.CASCADE, related_name="owners")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    added_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["id"]
        constraints = [models.UniqueConstraint(fields=["instance", "user"], name="unique_owner_per_instance_and_user")]
        db_table_comment = (
            "A user or service account that owns an always-on instance. Owners can push events to it, and manage it "
            "and its owners when they hold the permissions."
        )
