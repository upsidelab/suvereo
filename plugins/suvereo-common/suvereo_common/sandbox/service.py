from abc import ABC, abstractmethod
from typing import TYPE_CHECKING, Any

from suvereo_common.sandbox.resources_config import SandboxResourcesConfig
from suvereo_common.sandbox.result import ExecResult
from suvereo_common.sandbox.sandbox import BaseSandbox

if TYPE_CHECKING:
    from suvereo_common.tools import BaseFileTool


class BaseSandboxService(ABC):
    """Hands out sandboxes by scope, so callers with the same scope share one sandbox.

    Scopes are strings by convention: ``conversation:<id>``, ``execution:<id>``,
    ``integration-sync:<id>``, ``job:<uuid>``.
    """

    @abstractmethod
    def get(self, data_set_id: Any, scope: str, resources_config: SandboxResourcesConfig | None = None) -> BaseSandbox:
        """Return the scope's sandbox, starting one if needed.

        Raises SandboxDisabled when the data set has no sandbox, SandboxUnavailable when one can't be started,
        and SandboxError for an invalid resources config.
        """

    @abstractmethod
    def release(self, data_set_id: Any, scope: str) -> None:
        """End the scope's sandbox."""

    @abstractmethod
    def sandbox_class(self, data_set_id: Any) -> type[BaseSandbox]:
        """Return the sandbox class of the data set's provider without starting a sandbox.

        Raises SandboxDisabled when the data set has no sandbox and SandboxUnavailable when its provider
        isn't installed.
        """

    @abstractmethod
    def tools(self, data_set_id: Any) -> list[type["BaseFileTool"]]:
        """Return the sandbox tools of the data set's provider without starting a sandbox.

        Raises SandboxDisabled when the data set has no sandbox and SandboxUnavailable when its provider
        isn't installed.
        """

    def report_reset(self, data_set_id: Any, scope: str, result: ExecResult) -> ExecResult:
        """Return a shell or Python result marked with a restart of the scope's sandbox not reported yet.

        The default reports nothing.
        """
        return result
