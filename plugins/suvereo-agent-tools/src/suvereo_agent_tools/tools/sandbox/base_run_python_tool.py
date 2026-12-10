from abc import ABC

from pydantic import BaseModel, Field

from suvereo_agent_tools.tools.sandbox.base_sandbox_tool import BaseSandboxTool


class RunPythonToolInput(BaseModel):
    code: str = Field(description="Python code to run.")


class BaseRunPythonTool(BaseSandboxTool, ABC):
    NAME = "run_python"
    ARGS_SCHEMA = RunPythonToolInput
    RETURN_DIRECT = False
    CONFIGURATION_ARGS = None

    def run(self, code: str) -> str:
        return self._run_in_sandbox(lambda sandbox: sandbox.python(code))
