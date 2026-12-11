from pydantic import BaseModel, Field

from suvereo_agent_tools.tools.sandbox.base_sandbox_tool import BaseSandboxTool


class RunPythonToolInput(BaseModel):
    code: str = Field(description="Python code to run.")


class RunPythonTool(BaseSandboxTool):
    NAME = "run_python"
    DESCRIPTION = (
        "Run Python 3 code in a persistent session in an isolated sandbox: variables and imports are kept between "
        "calls, like a notebook. Use it for calculations, data analysis, charts and file conversion. Check which "
        "libraries are installed before relying on one; there is no internet access. Files the user sent are in "
        "{input_dir}. Save files for the user to {output_dir}: new or changed files there are sent to the user. Print what you need to see. Each call has a "
        "time limit."
    )
    ARGS_SCHEMA = RunPythonToolInput
    RETURN_DIRECT = False
    CONFIGURATION_ARGS = None

    def run(self, code: str) -> str:
        return self._run_in_sandbox(lambda sandbox: sandbox.python(code))
