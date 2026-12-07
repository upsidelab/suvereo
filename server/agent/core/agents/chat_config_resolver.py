from suvereo_common.agents import BaseAgent
from suvereo_common.config import AgentConfigWithDefaults

from agent.core.agents.agent_config_resolver import AgentConfigResolver
from agent.core.agents.default_config import DefaultAgentConfig, get_default_config


class ChatConfigResolver(AgentConfigResolver):
    def defaults(self) -> DefaultAgentConfig:
        return get_default_config()

    def partial_config(self, agent_class: type[BaseAgent]) -> AgentConfigWithDefaults:
        return agent_class.get_config()
