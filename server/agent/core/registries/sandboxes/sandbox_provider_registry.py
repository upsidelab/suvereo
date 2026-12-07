from suvereo_common.sandbox import BaseSandboxProvider, BaseSandboxProviderRegistry, SandboxDisabled, SandboxUnavailable
from utils.base_registry import BaseRegistry

from catalog.models import DataSet
from pecl import settings


class SandboxProviderRegistry(BaseRegistry[BaseSandboxProvider], BaseSandboxProviderRegistry):
    plugin_base = BaseSandboxProvider

    def get_provider_classes(self) -> list[type[BaseSandboxProvider]]:
        return [self._get_plugin_class_by_path(path) for path in settings.SANDBOX_PROVIDERS]

    def provider_names(self) -> list[str]:
        return [cls.NAME for cls in self.get_provider_classes()]

    def provider_class_by_name(self, name: str) -> type[BaseSandboxProvider]:
        return {cls.NAME: cls for cls in self.get_provider_classes()}[name]

    def provider_for_dataset(self, data_set_id: int) -> BaseSandboxProvider:
        return self.provider_instance_for(self.get_data_set(data_set_id))

    @staticmethod
    def get_data_set(data_set_id: int) -> DataSet | None:
        return DataSet.all_objects.filter(pk=data_set_id).first()

    def provider_instance_for(self, data_set: DataSet | None) -> BaseSandboxProvider:
        if data_set is None or not data_set.sandbox_provider:
            raise SandboxDisabled()
        return self.provider_instance_by_name(data_set.sandbox_provider)

    def provider_instance_by_name(self, name: str) -> BaseSandboxProvider:
        try:
            provider_class = self.provider_class_by_name(name)
        except KeyError as e:
            raise SandboxUnavailable(f"Sandbox provider '{name}' isn't installed.") from e
        try:
            return provider_class()
        except Exception as e:
            raise SandboxUnavailable(f"Sandbox provider '{name}' could not start: {e}") from e
