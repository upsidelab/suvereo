from itertools import count

from pydantic import BaseModel
from suvereo_common.sandbox import (
    BaseSandbox,
    BaseSandboxProvider,
    ExecResult,
    FileInfo,
    ResolvedSandboxResourcesConfig,
    SandboxTemplate,
)
from suvereo_common.tools import BaseFileTool

MOCK_TEMPLATE = SandboxTemplate(name="python-data", image="suvereo/sandbox-python")


class MockSandbox(BaseSandbox):
    WORKSPACE = "/workspace"
    OUTPUT_DIR = "/workspace/output"
    STATE_DIR = "/workspace/.suvereo"

    def __init__(self, ref: str):
        self.ref = ref

    def shell(self, command: str, timeout: int | None = None) -> ExecResult:
        return ExecResult(exit_code=0, stdout="", stderr="")

    def python(self, code: str, timeout: int | None = None) -> ExecResult:
        return ExecResult(exit_code=0, stdout="", stderr="")

    def exec(self, command: str, timeout: int | None = None, cwd: str | None = None) -> ExecResult:
        return ExecResult(exit_code=0, stdout="", stderr="")

    def put_file(self, path: str, content: bytes) -> None:
        pass

    def get_file(self, path: str) -> bytes:
        return b""

    def list_files(self, path: str | None = None) -> list[FileInfo]:
        return []


class MockSandboxTool(BaseFileTool):
    NAME = "mock_sandbox_tool"
    DESCRIPTION = "Runs nothing."
    ARGS_SCHEMA = BaseModel
    RETURN_DIRECT = False

    def run(self) -> str:
        return ""


class MockSandboxProvider(BaseSandboxProvider):
    NAME = "Mock"
    SANDBOX = MockSandbox
    TOOLS = [MockSandboxTool]
    alive: set[str] = set()
    created: list[tuple[ResolvedSandboxResourcesConfig, dict[str, str]]] = []
    destroyed: list[str] = []
    fail_with: Exception | None = None
    fail_attach_with: Exception | None = None
    fail_destroy_of: set[str] = set()
    _refs = count(1)

    @classmethod
    def reset(cls) -> None:
        cls.alive, cls.created, cls.destroyed = set(), [], []
        cls.fail_with = cls.fail_attach_with = None
        cls.fail_destroy_of = set()

    def create(self, resources_config: ResolvedSandboxResourcesConfig, labels: dict[str, str]) -> str:
        if self.fail_with:
            raise self.fail_with
        ref = f"sandbox-{next(self._refs)}"
        self.alive.add(ref)
        self.created.append((resources_config, labels))
        return ref

    def attach(self, sandbox_ref: str) -> BaseSandbox:
        if self.fail_attach_with:
            raise self.fail_attach_with
        return MockSandbox(sandbox_ref)

    def is_alive(self, sandbox_ref: str) -> bool:
        return sandbox_ref in self.alive

    def destroy(self, sandbox_ref: str) -> None:
        if self.fail_with or sandbox_ref in self.fail_destroy_of:
            raise self.fail_with or ConnectionError("host down")
        self.alive.discard(sandbox_ref)
        self.destroyed.append(sandbox_ref)


class MockSandboxlessProvider(MockSandboxProvider):
    NAME = "Sandboxless"
    SANDBOX = None


class MockUnconfiguredSandboxProvider(MockSandboxProvider):
    NAME = "Unconfigured"

    def __init__(self):
        raise KeyError("DOCKER_HOST")
