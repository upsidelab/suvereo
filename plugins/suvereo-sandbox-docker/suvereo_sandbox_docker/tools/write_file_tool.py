import posixpath

from pydantic import BaseModel, Field
from suvereo_agent_tools import BaseSandboxTool
from suvereo_common.sandbox import BaseSandbox, ExecResult, SandboxError, SandboxUnavailable

from suvereo_sandbox_docker.sandbox import DockerSandbox


class WriteFileToolInput(BaseModel):
    path: str = Field(description=f"Path of the file in the sandbox, e.g. {DockerSandbox.WORKSPACE}/script.py.")
    content: str = Field(description="The whole content of the file.")


class WriteFileTool(BaseSandboxTool):
    SANDBOX = DockerSandbox
    NAME = "write_file"
    DESCRIPTION = (
        "Write a text file in the sandbox, replacing it if it exists; missing folders are created. Use it for "
        "scripts, data and documents instead of echo or heredocs, which break on quotes. Relative paths start in "
        f"{DockerSandbox.WORKSPACE}. Files written to {DockerSandbox.OUTPUT_DIR} are sent to the user."
    )
    ARGS_SCHEMA = WriteFileToolInput
    RETURN_DIRECT = False
    CONFIGURATION_ARGS = None

    def run(self, path: str, content: str) -> str:
        full_path = posixpath.join(DockerSandbox.WORKSPACE, path)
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
