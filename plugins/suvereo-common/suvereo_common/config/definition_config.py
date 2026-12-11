from typing import ClassVar

from suvereo_common.config.base import AgentConfigWithDefaults, ToolConfig


class DefinitionConfigMixin:
    """The config a definition (an agentic execution or an always-on agent) gives its agent.

    ``SYSTEM_PROMPT`` replaces the agent's prompt and ``TOOLS`` replaces its tools; ``None`` keeps the agent's own.
    Override ``get_config`` for anything else, e.g. to extend the agent's tools instead of replacing them.
    """

    SYSTEM_PROMPT: ClassVar[str | None] = None
    TOOLS: ClassVar[list[ToolConfig] | None] = None

    @classmethod
    def get_config(cls, agent_config: AgentConfigWithDefaults) -> AgentConfigWithDefaults:
        """The config the definition runs its agent with, given the agent's own config.

        Args:
            agent_config: The agent's own config, as returned by ``BaseAgent.get_config``.

        Returns:
            The agent's config with the definition's prompt and tools laid over it. Fields left unset still fall
            back to the host's defaults.
        """
        update: dict = {}
        if cls.SYSTEM_PROMPT is not None:
            update["system_prompt"] = cls.SYSTEM_PROMPT
        if cls.TOOLS is not None:
            update["tools"] = cls.TOOLS
        return agent_config.model_copy(update=update)
