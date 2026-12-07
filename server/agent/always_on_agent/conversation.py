from suvereo_common.always_on_agent import AlwaysOnConversationInterface, BaseAlwaysOnAgentDefinition
from suvereo_common.response_validation import ToolScratchpad

from agent.always_on_agent.config_resolver import AlwaysOnConfigResolver
from agent.conversation.manager import ConversationManager
from agent.models import AlwaysOnAgentTurn, Conversation


class AlwaysOnConversation(AlwaysOnConversationInterface):
    def __init__(
        self, conversation: Conversation, definition: type[BaseAlwaysOnAgentDefinition], turn: AlwaysOnAgentTurn
    ) -> None:
        self._conversation = conversation
        self._config_resolver = AlwaysOnConfigResolver(definition, turn)
        self._tool_scratchpad = ToolScratchpad()

    def ask(self, message: str, streaming: bool) -> str:
        return ConversationManager().get_answer(
            self._conversation,
            message,
            streaming=streaming,
            tool_scratchpad=self._tool_scratchpad,
            config_resolver=self._config_resolver,
        )

    @property
    def tool_scratchpad(self) -> ToolScratchpad:
        return self._tool_scratchpad
