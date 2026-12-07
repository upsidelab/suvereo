from suvereo_common.agentic_execution import BaseAgenticExecutionDefinition
from suvereo_common.config import LLMToolConfig

from agent.agentic_execution.config_resolver import AgenticExecutionConfigResolver
from agent.core.agents.tests.test_chat_config_resolver import AgentTool, ResolvedAgent
from agent.core.memory import PersistentChatHistory


class Execution(BaseAgenticExecutionDefinition):
    EXECUTION_KEY = "resolved-execution"
    AGENT_KEY = ResolvedAgent.AGENT_KEY
    NAME = "Resolved execution"

    def execute(self, input_data, conversation):
        return ""


class PromptedExecution(Execution):
    SYSTEM_PROMPT = "execution prompt"
    TOOLS = [LLMToolConfig(tool_class=AgentTool), LLMToolConfig(tool_class=AgentTool)]


class TestAgenticExecutionConfigResolver:
    def test_keeps_the_agents_prompt_and_tools_when_the_definition_has_none(self):
        config = AgenticExecutionConfigResolver(Execution).resolve(ResolvedAgent)

        assert config.system_prompt == "agent prompt"
        assert config.tools == ResolvedAgent.TOOLS

    def test_definition_prompt_and_tools_win_over_the_agents(self):
        config = AgenticExecutionConfigResolver(PromptedExecution).resolve(ResolvedAgent)

        assert config.system_prompt == "execution prompt"
        assert config.tools == PromptedExecution.TOOLS

    def test_uses_the_default_memory(self):
        assert AgenticExecutionConfigResolver(Execution).resolve(ResolvedAgent).memory.chat_history_class is (
            PersistentChatHistory
        )
