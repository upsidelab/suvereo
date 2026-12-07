from suvereo_common.agentic_execution import BaseAgenticExecutionDefinition
from suvereo_common.agents import BaseAgent
from suvereo_common.config import AgentConfigWithDefaults

from agent.core.agents.agent_config_resolver import AgentConfigResolver
from agent.core.agents.default_config import DefaultAgentConfig, get_default_config


class AgenticExecutionConfigResolver(AgentConfigResolver):
    def __init__(self, definition: type[BaseAgenticExecutionDefinition]) -> None:
        self._definition = definition

    def defaults(self) -> DefaultAgentConfig:
        return get_default_config()

    def partial_config(self, agent_class: type[BaseAgent]) -> AgentConfigWithDefaults:
        return self._definition.get_config(agent_class.get_config())
