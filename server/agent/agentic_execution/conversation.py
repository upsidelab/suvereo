from suvereo_common.agentic_execution import BaseAgenticExecutionDefinition, ExecutionConversationInterface
from suvereo_common.response_validation import ToolScratchpad

from agent.agentic_execution.config_resolver import AgenticExecutionConfigResolver
from agent.conversation.manager import ConversationManager
from agent.core.agents.config_overrides import AgentConfigOverrides
from agent.models.conversation import Conversation


class ExecutionConversation(ExecutionConversationInterface):
    def __init__(
        self,
        conversation: Conversation,
        definition: type[BaseAgenticExecutionDefinition],
        overrides: AgentConfigOverrides | None = None,
    ) -> None:
        self._conversation = conversation
        self._config_resolver = AgenticExecutionConfigResolver(definition)
        self._overrides = overrides
        self._tool_scratchpad = ToolScratchpad()

    def ask(self, message: str) -> str:
        return ConversationManager().get_answer(
            self._conversation,
            message,
            streaming=False,
            tool_scratchpad=self._tool_scratchpad,
            config_resolver=self._config_resolver,
            overrides=self._overrides,
        )

    @property
    def tool_scratchpad(self) -> ToolScratchpad:
        return self._tool_scratchpad
