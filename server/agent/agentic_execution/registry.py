import logging

from django.conf import settings
from suvereo_common.agentic_execution import BaseAgenticExecutionDefinition
from utils.base_registry import BaseRegistry

logger = logging.getLogger(__name__)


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

    # A definition that cannot load is skipped, so one broken plugin path does not break the runs history.
    def names_by_key(self) -> dict[str, str]:
        names: dict[str, str] = {}
        for path in settings.AVAILABLE_AGENTIC_EXECUTION_DEFINITIONS:
            try:
                definition = self._get_plugin_class_by_path(path)
                names.setdefault(definition.EXECUTION_KEY, definition.NAME)
            except Exception:
                logger.exception("Cannot load the agentic execution definition %s to name its runs.", path)
        return names
