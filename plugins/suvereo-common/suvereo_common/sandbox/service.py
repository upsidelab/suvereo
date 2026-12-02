from abc import ABC, abstractmethod
from typing import Any

from suvereo_common.sandbox.sandbox import BaseSandbox
from suvereo_common.sandbox.spec import SandboxSpec


class BaseSandboxService(ABC):
    """Hands out sandboxes by scope, so callers with the same scope share one sandbox.

    Scopes are strings by convention: ``conversation:<id>``, ``execution:<id>``,
    ``integration-sync:<id>``, ``job:<uuid>``.
    """

    @abstractmethod
    def get(self, data_set_id: Any, scope: str, spec: SandboxSpec | None = None) -> BaseSandbox:
        """Return the scope's sandbox, starting one if needed.

        Raises SandboxDisabled when the data set has no sandbox, SandboxUnavailable when one can't be started,
        and SandboxError for an invalid spec.
        """

    @abstractmethod
    def release(self, data_set_id: Any, scope: str) -> None:
        """End the scope's sandbox."""
