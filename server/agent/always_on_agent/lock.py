from django.core.cache import cache


class InstanceTurnLock:
    TIMEOUT_SECONDS = 600

    def __init__(self, instance_id: int) -> None:
        self._key = f"always-on-agent-instance:{instance_id}:turns"

    def acquire(self) -> bool:
        return cache.add(self._key, True, timeout=self.TIMEOUT_SECONDS)

    def renew(self) -> None:
        cache.set(self._key, True, timeout=self.TIMEOUT_SECONDS)

    def release(self) -> None:
        cache.delete(self._key)
