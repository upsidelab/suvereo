from pydantic import BaseModel, Field

from suvereo_sandbox_docker.sandbox import DockerSandbox
from suvereo_sandbox_docker.tools.base_sandbox_tool import BaseSandboxTool


class RunShellToolInput(BaseModel):
    command: str = Field(description="Bash command to run.")


class RunShellTool(BaseSandboxTool):
    NAME = "run_shell"
    DESCRIPTION = (
        "Run a bash command in the same sandbox as run_python, in a persistent shell: the working directory, "
        "environment variables and functions are kept between calls. There is no internet access. Background jobs "
        f"(cmd &) keep running; redirect their output to a file. Save files for the user to {DockerSandbox.OUTPUT_DIR}: new or "
        "changed files there are sent to the user. Each call has a time limit; a command that runs over is interrupted."
    )
    ARGS_SCHEMA = RunShellToolInput
    RETURN_DIRECT = False
    CONFIGURATION_ARGS = None

    def run(self, command: str) -> str:
        return self._run_in_sandbox(lambda sandbox: sandbox.shell(command))
