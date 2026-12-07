from suvereo_common.agents import BaseAgent
from suvereo_common.always_on_agent import BaseAlwaysOnAgentDefinition
from suvereo_common.config import AgentConfigWithDefaults

from agent.always_on_agent.chat_history import AlwaysOnChatHistory
from agent.core.agents.agent_config_resolver import AgentConfigResolver
from agent.core.agents.default_config import DefaultAgentConfig, get_default_config
from agent.models import AlwaysOnAgentTurn


class AlwaysOnConfigResolver(AgentConfigResolver):
    def __init__(self, definition: type[BaseAlwaysOnAgentDefinition], turn: AlwaysOnAgentTurn) -> None:
        self._definition = definition
        self._turn = turn

    def defaults(self) -> DefaultAgentConfig:
        defaults = get_default_config()
        return defaults.model_copy(
            update={
                "memory": defaults.memory.model_copy(
                    update={"chat_history_class": AlwaysOnChatHistory.for_turn(self._turn)}
                )
            }
        )

    def partial_config(self, agent_class: type[BaseAgent]) -> AgentConfigWithDefaults:
        return self._definition.get_config(agent_class.get_config())
