import pytest
from model_bakery import baker

from agent.always_on_agent.inbox_queue import InboxQueue, render_event
from agent.always_on_agent.lock import InstanceTurnLock
from agent.always_on_agent.tasks import process_inbox_queue_task
from agent.models import AlwaysOnAgentEvent, AlwaysOnAgentInstance, AlwaysOnAgentTurn

NORMAL = AlwaysOnAgentEvent.Priority.NORMAL
HIGH = AlwaysOnAgentEvent.Priority.HIGH


@pytest.fixture
def instance(conversation):
    return baker.make(AlwaysOnAgentInstance, conversation=conversation, status=AlwaysOnAgentInstance.Status.RUNNING)


@pytest.fixture(autouse=True)
def woken(monkeypatch):
    calls = []
    monkeypatch.setattr(process_inbox_queue_task, "delay", calls.append)
    return calls


def process_all(instance, run_turn):
    queue = InboxQueue(instance)
    for _ in range(20):
        queue.process_next(run_turn)


def add_event(instance, priority=NORMAL, **payload):
    return AlwaysOnAgentEvent.objects.create(
        instance=instance, type="order.created", payload=payload, priority=priority
    )


def finished_turn(event, status=AlwaysOnAgentTurn.Status.DONE):
    return event.turns.create(status=status)


class RecordingTurns:
    def __init__(self, failing_payload_keys=()):
        self.events = []
        self._failing = set(failing_payload_keys)

    def __call__(self, event):
        self.events.append(event)
        failed = bool(self._failing & set(event.payload))
        return finished_turn(event, AlwaysOnAgentTurn.Status.FAILED if failed else AlwaysOnAgentTurn.Status.DONE)


@pytest.mark.django_db
class TestPush:
    def test_stores_a_pending_event(self, instance, woken):
        event = InboxQueue(instance).push("order.created", {"order_id": 1}, HIGH)
        assert (event.instance, event.type, event.payload, event.priority) == (
            instance,
            "order.created",
            {"order_id": 1},
            HIGH,
        )
        assert (event.status, event.attempts) == (AlwaysOnAgentEvent.Status.PENDING, 0)

    def test_wakes_the_instance_only_after_commit(self, instance, woken, django_capture_on_commit_callbacks):
        with django_capture_on_commit_callbacks(execute=False) as callbacks:
            InboxQueue(instance).push("order.created", {}, NORMAL)
        assert woken == []
        for callback in callbacks:
            callback()
        assert woken == [instance.pk]


@pytest.mark.django_db
class TestProcessNext:
    def test_processes_by_priority_then_fifo(self, instance):
        add_event(instance, NORMAL, n=1)
        add_event(instance, HIGH, n=2)
        add_event(instance, NORMAL, n=3)
        turns = RecordingTurns()
        process_all(instance, turns)
        assert [event.payload["n"] for event in turns.events] == [2, 1, 3]

    def test_event_is_claimed_before_its_turn_and_done_after(self, instance):
        event = add_event(instance)
        seen = {}

        def run_turn(claimed):
            claimed.refresh_from_db()
            seen["status"], seen["attempts"] = claimed.status, claimed.attempts
            return finished_turn(claimed)

        InboxQueue(instance).process_next(run_turn)
        event.refresh_from_db()
        assert seen == {"status": AlwaysOnAgentEvent.Status.PROCESSING, "attempts": 1}
        assert (event.status, event.attempts) == (AlwaysOnAgentEvent.Status.DONE, 1)

    def test_failed_turn_fails_its_event_and_the_inbox_moves_on(self, instance):
        failing = add_event(instance, boom=True)
        following = add_event(instance, n=2)
        turns = RecordingTurns(failing_payload_keys=["boom"])
        process_all(instance, turns)
        failing.refresh_from_db()
        following.refresh_from_db()
        assert failing.status == AlwaysOnAgentEvent.Status.FAILED
        assert following.status == AlwaysOnAgentEvent.Status.DONE
        assert len(turns.events) == 2

    def test_events_that_are_not_pending_are_left_alone(self, instance):
        for status in (
            AlwaysOnAgentEvent.Status.PROCESSING,
            AlwaysOnAgentEvent.Status.DONE,
            AlwaysOnAgentEvent.Status.FAILED,
        ):
            event = add_event(instance)
            AlwaysOnAgentEvent.objects.filter(pk=event.pk).update(status=status)
        turns = RecordingTurns()
        InboxQueue(instance).process_next(turns)
        assert turns.events == []

    def test_only_the_instances_own_events_are_processed(self, instance, conversation, user, data_set):
        other = baker.make(
            AlwaysOnAgentInstance,
            conversation=baker.make(type(conversation), user=user, data_set=data_set),
            status=AlwaysOnAgentInstance.Status.RUNNING,
        )
        add_event(other, n=99)
        add_event(instance, n=1)
        turns = RecordingTurns()
        InboxQueue(instance).process_next(turns)
        assert [event.payload["n"] for event in turns.events] == [1]

    @pytest.mark.parametrize("status", [AlwaysOnAgentInstance.Status.PAUSED, AlwaysOnAgentInstance.Status.STOPPED])
    def test_instance_that_is_not_running_is_not_processed(self, instance, status, woken):
        instance.status = status
        instance.save()
        add_event(instance)
        turns = RecordingTurns()
        InboxQueue(instance).process_next(turns)
        assert turns.events == []
        assert AlwaysOnAgentEvent.objects.get().status == AlwaysOnAgentEvent.Status.PENDING
        assert woken == []

    def test_instance_paused_during_a_turn_is_not_woken_again(self, instance, woken):
        add_event(instance, n=1)
        add_event(instance, n=2)

        def pause_during_turn(event):
            AlwaysOnAgentInstance.objects.filter(pk=instance.pk).update(status=AlwaysOnAgentInstance.Status.PAUSED)
            return finished_turn(event)

        InboxQueue(instance).process_next(pause_during_turn)
        assert AlwaysOnAgentEvent.objects.filter(status=AlwaysOnAgentEvent.Status.PENDING).count() == 1
        assert woken == []

    def test_runs_one_event_and_wakes_again_while_more_are_pending(self, instance, woken):
        add_event(instance, n=1)
        add_event(instance, n=2)
        turns = RecordingTurns()
        InboxQueue(instance).process_next(turns)
        assert [event.payload["n"] for event in turns.events] == [1]
        assert woken == [instance.pk]

    def test_does_nothing_while_another_worker_holds_the_lock(self, instance):
        add_event(instance)
        held = InstanceTurnLock(instance.pk)
        assert held.acquire()
        turns = RecordingTurns()
        InboxQueue(instance).process_next(turns)
        assert turns.events == []
        assert not InstanceTurnLock(instance.pk).acquire()

    def test_releases_the_lock_when_it_is_done(self, instance):
        add_event(instance)
        InboxQueue(instance).process_next(RecordingTurns())
        assert InstanceTurnLock(instance.pk).acquire()

    def test_releases_the_lock_when_the_runner_raises(self, instance):
        add_event(instance)

        def broken_runner(event):
            raise RuntimeError("worker bug")

        with pytest.raises(RuntimeError):
            InboxQueue(instance).process_next(broken_runner)
        assert InstanceTurnLock(instance.pk).acquire()

    def test_event_pushed_just_before_the_lock_is_released_wakes_the_instance_again(self, instance, woken, monkeypatch):
        release = InstanceTurnLock.release

        def release_after_late_event(lock):
            add_event(instance, n=1)
            release(lock)

        monkeypatch.setattr(InstanceTurnLock, "release", release_after_late_event)
        InboxQueue(instance).process_next(RecordingTurns())
        assert woken == [instance.pk]

    def test_does_not_wake_again_when_nothing_is_pending(self, instance, woken):
        add_event(instance)
        InboxQueue(instance).process_next(RecordingTurns())
        assert woken == []


@pytest.mark.django_db
def test_render_event_shows_type_and_payload(instance):
    text = render_event(add_event(instance, order_id=4521))
    assert "order.created" in text
    assert '"order_id": 4521' in text
