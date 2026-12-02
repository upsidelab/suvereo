from django.conf import settings
from suvereo_common.always_on_agent import BaseAlwaysOnAgentDefinition
from utils.base_registry import BaseRegistry


class AlwaysOnAgentDefinitionRegistry(BaseRegistry[BaseAlwaysOnAgentDefinition]):
    plugin_base = BaseAlwaysOnAgentDefinition

    def get_all(self) -> list[type[BaseAlwaysOnAgentDefinition]]:
        return [self._get_plugin_class_by_path(path) for path in settings.AVAILABLE_ALWAYS_ON_AGENT_DEFINITIONS]

    def get_by_key(self, key: str) -> type[BaseAlwaysOnAgentDefinition]:
        for cls in self.get_all():
            if key == cls.ALWAYS_ON_AGENT_KEY:
                return cls
        raise KeyError(f"No always-on definition registered with ALWAYS_ON_AGENT_KEY='{key}'.")

    def get_by_agent_type(self, agent_type: str) -> list[type[BaseAlwaysOnAgentDefinition]]:
        return [cls for cls in self.get_all() if agent_type == cls.AGENT_KEY]
