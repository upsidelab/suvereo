from importlib import import_module

from suvereo_common.repositories import BaseDataSetRepository
from suvereo_common.sandbox import BaseSandboxProvider, BaseSandboxProviderRegistry, SandboxDisabled
from utils.base_registry import BaseRegistry

from agent.core.repositories import DjangoDataSetRepository
from pecl import settings


class SandboxProviderRegistry(BaseRegistry[BaseSandboxProvider], BaseSandboxProviderRegistry):
    plugin_base = BaseSandboxProvider

    def __init__(self, data_set_repo: BaseDataSetRepository | None = None):
        if data_set_repo is None:
            module_path, class_name = settings.CATALOG_MODELS["data_set"].rsplit(".", 1)
            data_set_model = getattr(import_module(module_path), class_name)
            self._data_set_repo = DjangoDataSetRepository(data_set_model)
        else:
            self._data_set_repo = data_set_repo

    def get_provider_classes(self) -> list[type[BaseSandboxProvider]]:
        return [self._get_plugin_class_by_path(path) for path in settings.SANDBOX_PROVIDERS]

    def provider_names(self) -> list[str]:
        return [cls.NAME for cls in self.get_provider_classes()]

    def provider_class_by_name(self, name: str) -> type[BaseSandboxProvider]:
        return {cls.NAME: cls for cls in self.get_provider_classes()}[name]

    def provider_for_dataset(self, data_set_id: int) -> BaseSandboxProvider:
        data_set = self._data_set_repo.get_by_id(data_set_id)
        if not data_set.sandbox_provider:
            raise SandboxDisabled()
        return self.provider_class_by_name(data_set.sandbox_provider)()
