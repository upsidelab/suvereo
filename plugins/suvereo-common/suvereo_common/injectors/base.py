from abc import ABC, abstractmethod

from langchain_core.chat_history import BaseChatMessageHistory
from suvereo_common.memory import BaseMemoryCompactor
from suvereo_common.response_validation import ToolScratchpad
from suvereo_common.sandbox import BaseSandbox, SandboxDisabled
from suvereo_common.structures import RepositoriesInstances


class BaseInjector(ABC):
    """Gives agents and tools access to data and conversation memory."""

    _sandbox: BaseSandbox | None = None

    def __init__(self, repositories: RepositoriesInstances):
        self.repositories = repositories

    @property
    @abstractmethod
    def chat_history(self) -> BaseChatMessageHistory:
        """The conversation's chat history."""

    @property
    @abstractmethod
    def memory_compactor(self) -> BaseMemoryCompactor | None:
        """The memory compactor, or None when compaction is off."""

    @property
    @abstractmethod
    def tool_scratchpad(self) -> ToolScratchpad:
        """The scratchpad tools share during an agentic execution."""

    @property
    def sandbox(self) -> BaseSandbox:
        """The conversation's sandbox, started on first use.

        Raises SandboxDisabled, on access or on the first call, when the data set has no sandbox or the agent's sandbox is turned off.
        """
        if self._sandbox is None:
            raise SandboxDisabled()
        return self._sandbox

    @sandbox.setter
    def sandbox(self, sandbox: BaseSandbox | None) -> None:
        self._sandbox = sandbox
