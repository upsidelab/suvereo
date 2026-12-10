from abc import ABC, abstractmethod
from typing import TYPE_CHECKING

from suvereo_common.sandbox.resources_config import ResolvedSandboxResourcesConfig
from suvereo_common.sandbox.sandbox import BaseSandbox

if TYPE_CHECKING:
    from suvereo_common.tools import BaseFileTool


class BaseSandboxProvider(ABC):
    """Creates and manages sandboxes on one kind of backend, such as Docker.

    Subclasses set ``NAME``, shown in the UI and stored on the data set, ``SANDBOX``, the sandbox class
    ``attach`` returns, and ``TOOLS``, the tools an agent gets when it uses this provider's sandboxes.
    Provider-specific tools can use its system's commands and paths.
    """

    NAME: str = None
    SANDBOX: type[BaseSandbox] = None
    TOOLS: list[type["BaseFileTool"]] = []

    @abstractmethod
    def create(self, resources_config: ResolvedSandboxResourcesConfig, labels: dict[str, str]) -> str:
        """Start a sandbox and return its reference."""

    @abstractmethod
    def attach(self, sandbox_ref: str) -> BaseSandbox:
        """Return a handle to a running sandbox."""

    @abstractmethod
    def is_alive(self, sandbox_ref: str) -> bool:
        """Return whether the sandbox is still running."""

    @abstractmethod
    def destroy(self, sandbox_ref: str) -> None:
        """Stop and remove the sandbox; does nothing if it is already gone."""
