import hashlib
import time
from unittest.mock import MagicMock

from suvereo_agent_tools.tools.sandbox.input_syncer import SYNCED_FILES_NAME
from suvereo_agent_tools.tools.sandbox.output_sender import KNOWN_FILES_NAME
from suvereo_common.sandbox import BaseSandbox, ExecResult, FileInfo, SandboxError
from suvereo_sandbox_docker import DockerSandbox

KNOWN_FILES_PATH = f"{DockerSandbox.STATE_DIR}/{KNOWN_FILES_NAME}"
SYNCED_FILES_PATH = f"{DockerSandbox.STATE_DIR}/{SYNCED_FILES_NAME}"


class MockSandbox(BaseSandbox):
    WORKSPACE = DockerSandbox.WORKSPACE
    INPUT_DIR = DockerSandbox.INPUT_DIR
    OUTPUT_DIR = DockerSandbox.OUTPUT_DIR
    STATE_DIR = DockerSandbox.STATE_DIR

    def __init__(self, result: ExecResult | None = None, writes: dict[str, bytes] | None = None):
        self.files: dict[str, bytes] = {}
        self.result = result or ExecResult(exit_code=0, stdout="", stderr="")
        self.writes = writes or {}
        self.calls: list[tuple[str, str]] = []
        self.reads: list[str] = []
        self.delay = 0.0

    def shell(self, command: str, timeout: int | None = None) -> ExecResult:
        return self._run("shell", command)

    def python(self, code: str, timeout: int | None = None) -> ExecResult:
        return self._run("python", code)

    def exec(self, command: str, timeout: int | None = None, cwd: str | None = None) -> ExecResult:
        return self._run("exec", command)

    def put_file(self, path: str, content: bytes) -> None:
        self.files[path] = content

    def get_file(self, path: str) -> bytes:
        self.reads.append(path)
        if path not in self.files:
            raise SandboxError(f"No such file: {path}")
        return self.files[path]

    def list_files(self, path: str | None = None) -> list[FileInfo]:
        return [
            FileInfo(path=file_path, size=len(content), sha256=hashlib.sha256(content).hexdigest())
            for file_path, content in sorted(self.files.items())
            if file_path.startswith(f"{path}/") and file_path not in (KNOWN_FILES_PATH, SYNCED_FILES_PATH)
        ]

    def _run(self, session: str, code: str) -> ExecResult:
        self.calls.append((session, code))
        time.sleep(self.delay)
        self.files.update(self.writes)
        return self.result


class MockFailingPutSandbox(MockSandbox):
    def __init__(self, error: SandboxError):
        super().__init__()
        self.error = error

    def put_file(self, path: str, content: bytes) -> None:
        raise self.error


def build_tool(tool_class, sandbox):
    injector = MagicMock()
    injector.sandbox = sandbox
    injector.repositories.conversation.list_uploaded_files.return_value = {}
    return tool_class(data_set_id=1, conversation_id=7, llm=MagicMock(), injector=injector, llm_registry=MagicMock())


def attach_calls(tool):
    return [call.args for call in tool._injector.repositories.conversation.attach_file.call_args_list]
