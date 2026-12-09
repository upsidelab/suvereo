from pydantic import BaseModel, Field

from suvereo_sandbox_docker.sandbox import DockerSandbox
from suvereo_sandbox_docker.tools.base_sandbox_tool import BaseSandboxTool


class RunPythonToolInput(BaseModel):
    code: str = Field(description="Python code to run.")


class RunPythonTool(BaseSandboxTool):
    NAME = "run_python"
    DESCRIPTION = (
        "Run Python 3 code in a persistent session in an isolated sandbox: variables and imports are kept between "
        "calls, like a notebook. Use it for calculations, data analysis, charts and file conversion. Call "
        "list_packages to see which libraries are installed; there is no internet access. Save files for the user to "
        f"{DockerSandbox.OUTPUT_DIR}: new or changed files there are sent to the user. Print what you need to see. "
        "Each call has a time limit."
    )
    ARGS_SCHEMA = RunPythonToolInput
    RETURN_DIRECT = False
    CONFIGURATION_ARGS = None

    def run(self, code: str) -> str:
        return self._run_in_sandbox(lambda sandbox: sandbox.python(code))
