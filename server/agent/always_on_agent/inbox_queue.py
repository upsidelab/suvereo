from collections.abc import Callable

from django.contrib.auth.base_user import AbstractBaseUser
from django.db import transaction
from django.utils import timezone

from agent.always_on_agent.lock import InstanceTurnLock
from agent.models import AlwaysOnAgentEvent, AlwaysOnAgentInstance, AlwaysOnAgentTurn


class InboxQueue:
    def __init__(self, instance: AlwaysOnAgentInstance) -> None:
        self._instance = instance

    def push(
        self, event_type: str, input: dict, priority: int, pushed_by: AbstractBaseUser | None = None
    ) -> AlwaysOnAgentEvent:
        event = AlwaysOnAgentEvent.objects.create(
            instance=self._instance,
            type=event_type,
            input=input,
            priority=priority,
            pushed_by=pushed_by,
        )
        transaction.on_commit(self._wake)
        return event

    def process_next(self, run_turn: Callable[[AlwaysOnAgentEvent], AlwaysOnAgentTurn]) -> None:
        lock = InstanceTurnLock(self._instance.pk)
        if not lock.acquire():
            return
        try:
            if self._is_running() and (event := self._claim_next()) is not None:
                self._finish(event, run_turn(event))
        finally:
            lock.release()
        # More events may be waiting, or one may have been pushed while the lock was held.
        self.wake_if_pending()

    def wake_if_pending(self) -> None:
        if self._is_running() and self._has_pending():
            self._wake()

    def _wake(self) -> None:
        from agent.always_on_agent.tasks import process_inbox_queue_task

        process_inbox_queue_task.delay(self._instance.pk)

    def _claim_next(self) -> AlwaysOnAgentEvent | None:
        with transaction.atomic():
            event = (
                self._instance.events.select_for_update(skip_locked=True)
                .filter(status=AlwaysOnAgentEvent.Status.PENDING)
                .order_by("-priority", "id")
                .first()
            )
            if event is not None:
                event.status = AlwaysOnAgentEvent.Status.IN_PROGRESS
                event.attempts += 1
                event.save(update_fields=["status", "attempts", "updated_at"])
            return event

    @staticmethod
    def _finish(event: AlwaysOnAgentEvent, turn: AlwaysOnAgentTurn) -> None:
        succeeded = turn.status == AlwaysOnAgentTurn.Status.FINISHED

        # TODO: Implement retry mechanism, defined by events event type
        event.status = AlwaysOnAgentEvent.Status.FINISHED if succeeded else AlwaysOnAgentEvent.Status.FAILED
        event.finished_at = timezone.now()
        event.save(update_fields=["status", "finished_at", "updated_at"])

    def _has_pending(self) -> bool:
        return self._instance.events.filter(status=AlwaysOnAgentEvent.Status.PENDING).exists()

    def _is_running(self) -> bool:
        self._instance.refresh_from_db(fields=["status"])
        return self._instance.status == AlwaysOnAgentInstance.Status.RUNNING
