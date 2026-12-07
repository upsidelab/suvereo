from abc import ABC, abstractmethod

from suvereo_common.sandbox.resources_config import ResolvedSandboxResourcesConfig
from suvereo_common.sandbox.sandbox import BaseSandbox


class BaseSandboxProvider(ABC):
    """Creates and manages sandboxes on one kind of backend, such as Docker.

    Subclasses set ``NAME``, shown in the UI and stored on the data set.
    """

    NAME: str = None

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
