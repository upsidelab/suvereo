from django.contrib.auth.base_user import AbstractBaseUser
from django.db import models, transaction


class InvalidStatusTransitionError(Exception):
    pass


class AlwaysOnAgentInstance(models.Model):
    class Status(models.TextChoices):
        RUNNING = "running", "Running"
        PAUSED = "paused", "Paused"
        STOPPED = "stopped", "Stopped"

    agent = models.ForeignKey("agent.Agent", on_delete=models.PROTECT, related_name="always_on_agent_instances")
    always_on_agent_key = models.CharField(max_length=255)
    conversation = models.OneToOneField(
        "agent.Conversation", on_delete=models.PROTECT, related_name="always_on_agent_instance"
    )
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.RUNNING)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    @property
    def owner(self) -> AbstractBaseUser:
        return self.conversation.user

    def pause(self) -> None:
        self._transition_to(self.Status.PAUSED)

    def resume(self) -> None:
        self._transition_to(self.Status.RUNNING)

    def stop(self) -> None:
        self._transition_to(self.Status.STOPPED)

    def _transition_to(self, target: "AlwaysOnAgentInstance.Status") -> None:
        sources = {
            self.Status.PAUSED: {self.Status.RUNNING},
            self.Status.RUNNING: {self.Status.PAUSED},
            self.Status.STOPPED: {self.Status.RUNNING, self.Status.PAUSED},
        }[target]
        with transaction.atomic():
            locked = type(self).objects.select_for_update().get(pk=self.pk)
            if locked.status not in sources:
                raise InvalidStatusTransitionError(locked.status)
            locked.status = target
            locked.save(update_fields=["status", "updated_at"])
        self.status = target

    class Meta:
        ordering = ["-created_at"]
        permissions = [
            ("manage_alwaysonagentinstance", "Can manage any always-on agent instance"),
            ("push_events_alwaysonagentinstance", "Can push events to own always-on agent instances"),
        ]
        db_table_comment = (
            "A running copy of an always-on agent. It owns one conversation and an inbox of events that wake the agent."
        )
