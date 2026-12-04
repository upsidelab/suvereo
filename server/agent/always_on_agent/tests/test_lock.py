from django.core.cache import cache

from agent.always_on_agent.lock import InstanceTurnLock
from agent.always_on_agent.time_limits import HARD_TIME_LIMIT_SECONDS, LOCK_TIMEOUT_SECONDS, SOFT_TIME_LIMIT_SECONDS


def test_only_one_holder_at_a_time():
    first, second = InstanceTurnLock(1), InstanceTurnLock(1)
    assert first.acquire()
    assert not second.acquire()
    first.release()
    assert second.acquire()
    second.release()


def test_locks_of_different_instances_are_independent():
    first, second = InstanceTurnLock(1), InstanceTurnLock(2)
    assert first.acquire() and second.acquire()
    first.release()
    second.release()


def test_release_does_not_free_a_lock_taken_over_after_expiry():
    expired, current = InstanceTurnLock(1), InstanceTurnLock(1)
    expired.acquire()
    cache.delete("always-on-agent-instance:1:turns")
    assert current.acquire()
    expired.release()
    assert not InstanceTurnLock(1).acquire()
    current.release()


def test_lock_outlives_the_hard_time_limit():
    assert SOFT_TIME_LIMIT_SECONDS < HARD_TIME_LIMIT_SECONDS < LOCK_TIMEOUT_SECONDS
