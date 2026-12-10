from abc import ABC

from pydantic import BaseModel, Field

from suvereo_agent_tools.tools.sandbox.base_sandbox_tool import BaseSandboxTool


class RunShellToolInput(BaseModel):
    command: str = Field(description="Command to run in the sandbox's shell.")


class BaseRunShellTool(BaseSandboxTool, ABC):
    NAME = "run_shell"
    ARGS_SCHEMA = RunShellToolInput
    RETURN_DIRECT = False
    CONFIGURATION_ARGS = None

    def run(self, command: str) -> str:
        return self._run_in_sandbox(lambda sandbox: sandbox.shell(command))
