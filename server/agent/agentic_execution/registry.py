from django.conf import settings
from suvereo_common.agentic_execution import BaseAgenticExecutionDefinition
from utils.base_registry import BaseRegistry


class AgenticExecutionDefinitionRegistry(BaseRegistry[BaseAgenticExecutionDefinition]):
    plugin_base = BaseAgenticExecutionDefinition

    def get_all(self) -> list[type[BaseAgenticExecutionDefinition]]:
        return [self._get_plugin_class_by_path(path) for path in settings.AVAILABLE_AGENTIC_EXECUTION_DEFINITIONS]

    def get_by_key(self, key: str) -> type[BaseAgenticExecutionDefinition]:
        for cls in self.get_all():
            if key == cls.EXECUTION_KEY:
                return cls
        raise KeyError(f"No agentic execution definition registered with EXECUTION_KEY='{key}'.")

    def get_by_agent_type(self, agent_type: str) -> list[type[BaseAgenticExecutionDefinition]]:
        return [cls for cls in self.get_all() if agent_type == cls.AGENT_KEY]

    # A definition that cannot load shows its key; the first loadable match wins. get_by_key refuses to run instead.
    def names_by_key(self) -> dict[str, str]:
        names: dict[str, str] = {}
        for definition in self._loadable_plugin_classes(settings.AVAILABLE_AGENTIC_EXECUTION_DEFINITIONS):
            key = getattr(definition, "EXECUTION_KEY", None)
            if key:
                names.setdefault(key, getattr(definition, "NAME", None) or key)
        return names
