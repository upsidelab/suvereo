from abc import ABC, abstractmethod

from suvereo_common.agents import BaseAgent
from suvereo_common.config import AgentConfig, AgentConfigWithDefaults

from agent.core.agents.default_config import DefaultAgentConfig, merge_config


class AgentConfigResolver(ABC):
    @abstractmethod
    def defaults(self) -> DefaultAgentConfig:
        pass

    @abstractmethod
    def partial_config(self, agent_class: type[BaseAgent]) -> AgentConfigWithDefaults:
        pass

    def resolve(self, agent_class: type[BaseAgent]) -> AgentConfig:
        return merge_config(self.partial_config(agent_class), self.defaults())
