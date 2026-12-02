import json
from collections.abc import Callable

from django.db import transaction

from agent.always_on_agent.lock import InstanceTurnLock
from agent.models import AlwaysOnAgentEvent, AlwaysOnAgentInstance, AlwaysOnAgentTurn


class InboxQueue:
    def __init__(self, instance: AlwaysOnAgentInstance) -> None:
        self._instance = instance

    def push(self, event_type: str, payload: dict, priority: int) -> AlwaysOnAgentEvent:
        event = AlwaysOnAgentEvent.objects.create(
            instance=self._instance,
            type=event_type,
            payload=payload,
            priority=priority,
        )
        transaction.on_commit(self._wake)
        return event

    def drain(self, run_turn: Callable[[AlwaysOnAgentEvent], AlwaysOnAgentTurn]) -> None:
        lock = InstanceTurnLock(self._instance.pk)
        if not lock.acquire():
            return
        try:
            while self._is_running() and (event := self._claim_next()) is not None:
                lock.renew()
                self._finish(event, run_turn(event))
        finally:
            lock.release()
        # An event pushed while the lock was held is not seen by the loop above.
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
                event.status = AlwaysOnAgentEvent.Status.PROCESSING
                event.attempts += 1
                event.save(update_fields=["status", "attempts", "updated_at"])
            return event

    @staticmethod
    def _finish(event: AlwaysOnAgentEvent, turn: AlwaysOnAgentTurn) -> None:
        succeeded = turn.status == AlwaysOnAgentTurn.Status.DONE

        # TODO: Implement retry mechanism, defined by events event type
        event.status = AlwaysOnAgentEvent.Status.DONE if succeeded else AlwaysOnAgentEvent.Status.FAILED
        event.save(update_fields=["status", "updated_at"])

    def _has_pending(self) -> bool:
        return self._instance.events.filter(status=AlwaysOnAgentEvent.Status.PENDING).exists()

    def _is_running(self) -> bool:
        self._instance.refresh_from_db(fields=["status"])
        return self._instance.status == AlwaysOnAgentInstance.Status.RUNNING


def render_event(event: AlwaysOnAgentEvent) -> str:
    # Temporary method
    # TODO: Implement events type deciding how it is rendered as a LLM message
    return f"Event of type '{event.type}':\n{json.dumps(event.payload, indent=2)}"
