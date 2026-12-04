import uuid

from django.core.cache import cache

from agent.always_on_agent.time_limits import LOCK_TIMEOUT_SECONDS


class InstanceTurnLock:
    def __init__(self, instance_id: int) -> None:
        self._key = f"always-on-agent-instance:{instance_id}:turns"
        self._token = uuid.uuid4().hex

    def acquire(self) -> bool:
        return cache.add(self._key, self._token, timeout=LOCK_TIMEOUT_SECONDS)

    def release(self) -> None:
        if cache.get(self._key) == self._token:
            cache.delete(self._key)
