from pydantic import BaseModel
from suvereo_common.agentic_execution import BaseAgenticExecutionDefinition
from suvereo_common.always_on_agent import BaseAlwaysOnAgentDefinition
from suvereo_common.config import AgentConfigWithDefaults, LLMToolConfig
from suvereo_common.tools import BaseLLMTool


class Tool(BaseLLMTool):
    NAME = "tool"
    DESCRIPTION = "tool"
    ARGS_SCHEMA = BaseModel
    RETURN_DIRECT = False

    def run(self):
        return ""


AGENT_CONFIG = AgentConfigWithDefaults(system_prompt="agent prompt", tools=[])
TOOLS = [LLMToolConfig(tool_class=Tool)]


class Execution(BaseAgenticExecutionDefinition):
    EXECUTION_KEY = "key"
    AGENT_KEY = "agent"
    NAME = "name"
    SYSTEM_PROMPT = "execution prompt"
    TOOLS = TOOLS

    def execute(self, input_data, conversation):
        return ""


class Instance(BaseAlwaysOnAgentDefinition):
    ALWAYS_ON_AGENT_KEY = "key"
    AGENT_KEY = "agent"
    NAME = "name"
    TOOLS = TOOLS


def test_definition_lays_its_prompt_and_tools_over_the_agents():
    config = Execution.get_config(AGENT_CONFIG)

    assert (config.system_prompt, config.tools) == ("execution prompt", TOOLS)


def test_unset_fields_keep_the_agents_values():
    config = Instance.get_config(AGENT_CONFIG)

    assert (config.system_prompt, config.tools) == ("agent prompt", TOOLS)


def test_a_definition_without_either_changes_nothing():
    class Plain(BaseAlwaysOnAgentDefinition):
        ALWAYS_ON_AGENT_KEY = "plain"
        AGENT_KEY = "agent"
        NAME = "plain"

    assert Plain.get_config(AGENT_CONFIG) == AGENT_CONFIG


def test_the_agents_config_is_not_modified():
    Execution.get_config(AGENT_CONFIG)

    assert (AGENT_CONFIG.system_prompt, AGENT_CONFIG.tools) == ("agent prompt", [])
