from abc import ABC, abstractmethod
from typing import Any

from suvereo_common.sandbox.provider import BaseSandboxProvider


class BaseSandboxProviderRegistry(ABC):
    """Registry of available sandbox providers."""

    @abstractmethod
    def get_provider_classes(self) -> list[type[BaseSandboxProvider]]:
        """Returns all registered provider classes."""

    @abstractmethod
    def provider_class_by_name(self, name: str) -> type[BaseSandboxProvider]:
        """Looks up a provider class by its ``NAME`` attribute."""

    @abstractmethod
    def provider_for_dataset(self, data_set_id: Any) -> BaseSandboxProvider:
        """Returns the data set's provider; raises SandboxDisabled when it has none."""
