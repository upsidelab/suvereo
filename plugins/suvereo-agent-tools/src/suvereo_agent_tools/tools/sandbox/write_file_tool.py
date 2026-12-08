import posixpath

from pydantic import BaseModel, Field
from suvereo_common.sandbox import BaseSandbox, ExecResult, SandboxError, SandboxUnavailable

from suvereo_agent_tools.tools.sandbox.base_sandbox_tool import BaseSandboxTool

WORKSPACE = "/workspace"


class WriteFileToolInput(BaseModel):
    path: str = Field(description="Path of the file in the sandbox, e.g. /workspace/script.py.")
    content: str = Field(description="The whole content of the file.")


class WriteFileTool(BaseSandboxTool):
    NAME = "write_file"
    DESCRIPTION = (
        "Write a text file in the sandbox, replacing it if it exists; missing folders are created. Use it for "
        "scripts, data and documents instead of echo or heredocs, which break on quotes. Relative paths start in "
        "/workspace. Files written to /workspace/output are sent to the user."
    )
    ARGS_SCHEMA = WriteFileToolInput
    RETURN_DIRECT = False
    CONFIGURATION_ARGS = None

    def run(self, path: str, content: str) -> str:
        full_path = posixpath.join(WORKSPACE, path)
        return self._run_in_sandbox(lambda sandbox: self._write(sandbox, full_path, content))

    @staticmethod
    def _write(sandbox: BaseSandbox, path: str, content: str) -> ExecResult:
        try:
            sandbox.put_file(path, content.encode())
        except SandboxUnavailable:
            raise
        except SandboxError as e:
            return ExecResult(exit_code=1, stdout="", stderr=f"{e}\n")
        return ExecResult(exit_code=0, stdout=f"Wrote {len(content)} characters to {path}.\n", stderr="")
