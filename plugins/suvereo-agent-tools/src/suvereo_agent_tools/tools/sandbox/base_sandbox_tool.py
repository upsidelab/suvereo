from abc import ABC
from collections.abc import Callable
from typing import Any

from suvereo_common.sandbox import BaseSandbox, ExecResult, SandboxDisabled, SandboxError
from suvereo_common.tools import BaseFileTool

from suvereo_agent_tools.tools.sandbox.conversation_locks import ConversationLocks
from suvereo_agent_tools.tools.sandbox.input_syncer import InputSyncer
from suvereo_agent_tools.tools.sandbox.output_sender import OutputSender
from suvereo_agent_tools.tools.sandbox.result_formatter import ResultFormatter

INPUT_DIR_PLACEHOLDER = "{input_dir}"
OUTPUT_DIR_PLACEHOLDER = "{output_dir}"
UNKNOWN_INPUT_DIR = "the sandbox's input folder"
UNKNOWN_OUTPUT_DIR = "the sandbox's output folder"
SANDBOX_DISABLED_MESSAGE = (
    "The sandbox is turned off for this agent or data set, so no code was run. "
    "Tell the user and answer without running code."
)
SANDBOX_UNAVAILABLE_MESSAGE = (
    "The sandbox is unavailable, so the code couldn't be run: {error}. "
    "Tell the user you couldn't run the code and don't make up a result."
)


class BaseSandboxTool(BaseFileTool, ABC):
    _conversation_locks = ConversationLocks()

    def __init__(self, *args: Any, **kwargs: Any):
        super().__init__(*args, **kwargs)
        for placeholder, folder in self._folders().items():
            self.DESCRIPTION = self.DESCRIPTION.replace(placeholder, folder)

    def _folders(self) -> dict[str, str]:
        try:
            sandbox = self._injector.sandbox
            return {INPUT_DIR_PLACEHOLDER: sandbox.INPUT_DIR, OUTPUT_DIR_PLACEHOLDER: sandbox.OUTPUT_DIR}
        except SandboxError:
            return {INPUT_DIR_PLACEHOLDER: UNKNOWN_INPUT_DIR, OUTPUT_DIR_PLACEHOLDER: UNKNOWN_OUTPUT_DIR}

    def _run_in_sandbox(self, execute: Callable[[BaseSandbox], ExecResult]) -> str:
        with self._conversation_locks.lock_for(self._conversation_id):
            return self._run_locked(execute)

    def _run_locked(self, execute: Callable[[BaseSandbox], ExecResult]) -> str:
        try:
            sandbox = self._injector.sandbox
            output_sender = OutputSender(sandbox, self._attach_file)
            output_sender.prepare()
            new_inputs, input_errors = InputSyncer(
                sandbox, self._injector.repositories.conversation, self._conversation_id
            ).sync()
            result = execute(sandbox)
        except SandboxDisabled:
            return SANDBOX_DISABLED_MESSAGE
        except SandboxError as e:
            return SANDBOX_UNAVAILABLE_MESSAGE.format(error=e)
        try:
            sent_files, send_errors = output_sender.send_new_files()
        except SandboxError as e:
            sent_files, send_errors = [], [f"the output folder couldn't be read ({e})"]
        return ResultFormatter().format(result, sent_files, send_errors, new_inputs, input_errors)

    def _attach_file(self, name: str, content: bytes, content_type: str) -> None:
        self._injector.repositories.conversation.attach_file(self._conversation_id, name, content, content_type)
