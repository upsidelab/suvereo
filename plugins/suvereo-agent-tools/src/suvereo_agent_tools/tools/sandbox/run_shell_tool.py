from pydantic import BaseModel, Field

from suvereo_agent_tools.tools.sandbox.base_sandbox_tool import BaseSandboxTool


class RunShellToolInput(BaseModel):
    command: str = Field(description="Command to run in the sandbox's shell.")


class RunShellTool(BaseSandboxTool):
    NAME = "run_shell"
    DESCRIPTION = (
        "Run a shell command in the same sandbox as run_python, in a persistent shell: the working directory, "
        "environment variables and functions are kept between calls. There is no internet access. Background jobs keep "
        "running; redirect their output to a file. Files the user sent are in {input_dir}. Save files for the user to "
        "{output_dir}: new or changed files there "
        "are sent to the user. Each call has a time limit; a command that runs over is interrupted."
    )
    ARGS_SCHEMA = RunShellToolInput
    RETURN_DIRECT = False
    CONFIGURATION_ARGS = None

    def run(self, command: str) -> str:
        return self._run_in_sandbox(lambda sandbox: sandbox.shell(command))
