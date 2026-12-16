from django.conf import settings
from django.contrib.auth.base_user import AbstractBaseUser
from django.db import models, transaction


class InvalidStatusTransitionError(Exception):
    pass


class AlwaysOnAgentInstance(models.Model):
    class Status(models.TextChoices):
        RUNNING = "running", "Running"
        PAUSED = "paused", "Paused"
        TERMINATED = "terminated", "Terminated"

    agent = models.ForeignKey("agent.Agent", on_delete=models.PROTECT, related_name="always_on_agent_instances")
    always_on_agent_key = models.CharField(max_length=255)
    conversation = models.OneToOneField(
        "agent.Conversation", on_delete=models.PROTECT, related_name="always_on_agent_instance"
    )
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.RUNNING)
    created_by_user = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    paused_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    @property
    def owner(self) -> AbstractBaseUser:
        return self.conversation.user

    @property
    def paused_by_someone_else(self) -> bool:
        return self.paused_by_id is not None and self.paused_by_id != self.conversation.user_id

    def pause(self, by: AbstractBaseUser) -> None:
        self._transition_to(self.Status.PAUSED, paused_by=by)

    def resume(self) -> None:
        self._transition_to(self.Status.RUNNING)

    def terminate(self) -> None:
        self._transition_to(self.Status.TERMINATED)

    def _transition_to(self, target: "AlwaysOnAgentInstance.Status", paused_by: AbstractBaseUser | None = None) -> None:
        sources = {
            self.Status.PAUSED: {self.Status.RUNNING},
            self.Status.RUNNING: {self.Status.PAUSED},
            self.Status.TERMINATED: {self.Status.RUNNING, self.Status.PAUSED},
        }[target]
        with transaction.atomic():
            locked = type(self).objects.select_for_update().get(pk=self.pk)
            if locked.status not in sources:
                raise InvalidStatusTransitionError(locked.status)
            locked.status = target
            locked.paused_by = paused_by
            locked.save(update_fields=["status", "paused_by", "updated_at"])
        self.status = target
        self.paused_by = paused_by

    class Meta:
        ordering = ["-created_at"]
        permissions = [
            ("manage_alwaysonagentinstance", "Can manage any always-on agent instance"),
            ("push_events_alwaysonagentinstance", "Can push events to own always-on agent instances"),
            ("manage_own_alwaysonagentinstance", "Can manage own always-on agent instances"),
        ]
        db_table_comment = (
            "A running copy of an always-on agent. It owns one conversation and an inbox of events that wake the agent."
        )
