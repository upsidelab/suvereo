from pydantic import BaseModel
from suvereo_common.agents import BaseAgent
from suvereo_common.config import LLMToolConfig
from suvereo_common.tools import BaseLLMTool

from agent.core.agents.chat_config_resolver import ChatConfigResolver
from agent.core.memory import PersistentChatHistory


class AgentTool(BaseLLMTool):
    NAME = "agent_tool"
    DESCRIPTION = "tool of the agent"
    ARGS_SCHEMA = BaseModel
    RETURN_DIRECT = False

    def run(self):
        return ""


class ResolvedAgent(BaseAgent):
    AGENT_KEY = "resolved-agent"
    NAME = "Resolved agent"
    SYSTEM_PROMPT = "agent prompt"
    TOOLS = [LLMToolConfig(tool_class=AgentTool)]

    def get_answer(self, input_text: str) -> str:
        return ""

    async def aget_answer(self, input_text: str) -> str:
        return ""


class TestChatConfigResolver:
    def test_resolves_the_agents_own_config_over_the_defaults(self):
        config = ChatConfigResolver().resolve(ResolvedAgent)

        assert config.system_prompt == "agent prompt"
        assert config.tools == ResolvedAgent.TOOLS
        assert config.memory.chat_history_class is PersistentChatHistory
