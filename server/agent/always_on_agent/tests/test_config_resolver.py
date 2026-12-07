from types import SimpleNamespace

from suvereo_common.always_on_agent import BaseAlwaysOnAgentDefinition
from suvereo_common.config import LLMToolConfig

from agent.always_on_agent.chat_history import AlwaysOnChatHistory
from agent.always_on_agent.config_resolver import AlwaysOnConfigResolver
from agent.core.agents.tests.test_chat_config_resolver import AgentTool, ResolvedAgent
from agent.core.memory import LLMMemoryCompactor

TURN = SimpleNamespace(pk=7)


class Definition(BaseAlwaysOnAgentDefinition):
    ALWAYS_ON_AGENT_KEY = "resolved-always-on"
    AGENT_KEY = ResolvedAgent.AGENT_KEY
    NAME = "Resolved always-on"


class PromptedDefinition(Definition):
    SYSTEM_PROMPT = "instance prompt"
    TOOLS = [LLMToolConfig(tool_class=AgentTool), LLMToolConfig(tool_class=AgentTool)]


class TestAlwaysOnConfigResolver:
    def test_keeps_the_agents_prompt_and_tools_when_the_definition_has_none(self):
        config = AlwaysOnConfigResolver(Definition, TURN).resolve(ResolvedAgent)

        assert config.system_prompt == "agent prompt"
        assert config.tools == ResolvedAgent.TOOLS

    def test_definition_prompt_and_tools_win_over_the_agents(self):
        config = AlwaysOnConfigResolver(PromptedDefinition, TURN).resolve(ResolvedAgent)

        assert config.system_prompt == "instance prompt"
        assert config.tools == PromptedDefinition.TOOLS

    def test_stores_history_through_the_always_on_chat_history(self):
        memory = AlwaysOnConfigResolver(Definition, TURN).resolve(ResolvedAgent).memory

        assert issubclass(memory.chat_history_class, AlwaysOnChatHistory)
        assert memory.chat_history_class.turn_id == TURN.pk
        assert memory.compactor_class is LLMMemoryCompactor
