from abc import ABC, abstractmethod
from typing import Any

from django.conf import settings
from suvereo_common.agentic_execution.memory import ToolScratchpad
from suvereo_common.agents import BaseAgent
from suvereo_common.builder import AgentBuilder
from utils.base_registry import BaseRegistry

from agent.core.agents.agent_config_resolver import AgentConfigResolver
from agent.core.agents.chat_config_resolver import ChatConfigResolver
from agent.core.agents.config_overrides import AgentConfigOverrides
from agent.models import Conversation


class AgentRegistryError(Exception):
    pass


class AgentNotFoundError(AgentRegistryError):
    pass


class AgentConfigError(AgentRegistryError):
    pass


class BaseAgentRegistry(ABC, BaseRegistry[BaseAgent]):
    plugin_base = BaseAgent

    @abstractmethod
    def get_conversation_agent(self, *args: Any, **kwargs: Any) -> BaseAgent:
        pass

    @abstractmethod
    async def aget_conversation_agent(self, *args: Any, **kwargs: Any) -> BaseAgent:
        pass

    @abstractmethod
    def get_agent_class_by_type(self, *args: Any, **kwargs: Any) -> type[BaseAgent]:
        pass


class AgentRegistry(BaseAgentRegistry):
    def get_conversation_agent(
        self,
        conversation: Conversation,
        streaming: bool,
        tool_scratchpad: ToolScratchpad | None = None,
        config_resolver: AgentConfigResolver | None = None,
        overrides: AgentConfigOverrides | None = None,
    ) -> BaseAgent:
        try:
            builder = self._build_agent_builder(conversation, streaming, tool_scratchpad, config_resolver, overrides)
            return builder.build()
        except Exception as e:
            raise AgentRegistryError(f"Failed to build agent for conversation {conversation.id}") from e

    async def aget_conversation_agent(
        self,
        conversation: Conversation,
        streaming: bool,
        tool_scratchpad: ToolScratchpad | None = None,
        config_resolver: AgentConfigResolver | None = None,
        overrides: AgentConfigOverrides | None = None,
    ) -> BaseAgent:
        try:
            builder = self._build_agent_builder(conversation, streaming, tool_scratchpad, config_resolver, overrides)
            return await builder.abuild()
        except Exception as e:
            raise AgentRegistryError(f"Failed to build agent for conversation {conversation.id}") from e

    def _build_agent_builder(
        self,
        conversation: Conversation,
        streaming: bool,
        tool_scratchpad: ToolScratchpad | None,
        config_resolver: AgentConfigResolver | None = None,
        overrides: AgentConfigOverrides | None = None,
    ) -> AgentBuilder:
        agent_class = self.get_agent_class_by_type(conversation.agent.agent_type)
        builder_cls = agent_class.BUILDER_CLASS or AgentBuilder
        config = (config_resolver or ChatConfigResolver()).resolve(agent_class)
        if overrides:
            config = overrides.apply(config)
        return builder_cls(
            agent_class=agent_class,
            config=config,
            conversation_id=conversation.id,
            streaming=streaming,
            tool_scratchpad=tool_scratchpad,
        )

    def get_agent_class_by_type(self, agent_type: str) -> type[BaseAgent]:
        agents = [agent for agent in self.get_plugin_classes() if agent_type == agent.AGENT_KEY]

        if not agents:
            raise AgentNotFoundError(f"Could not find agent type '{agent_type}'.")

        return agents[0]

    # A class that cannot load shows its type; the first loadable match wins. get_agent_class_by_type refuses instead.
    def display_names_by_type(self) -> dict[str, str]:
        names: dict[str, str] = {}
        for agent_class in self._loadable_plugin_classes(self._get_plugin_paths()):
            agent_type = getattr(agent_class, "AGENT_KEY", None)
            if agent_type:
                names.setdefault(agent_type, getattr(agent_class, "NAME", None) or agent_type)
        return names

    def get_plugin_classes(self) -> list[type[BaseAgent]]:
        return [self._get_plugin_class_by_path(path) for path in self._get_plugin_paths()]

    @staticmethod
    def _get_plugin_paths() -> list[str]:
        return settings.AVAILABLE_AGENTS
