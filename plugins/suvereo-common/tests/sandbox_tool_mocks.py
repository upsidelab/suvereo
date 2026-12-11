from typing import Any

from pydantic import BaseModel
from suvereo_common.sandbox import SandboxUnavailable
from suvereo_common.tools import BaseFileTool


class MockSandboxTool(BaseFileTool):
    NAME = "run_code"
    DESCRIPTION = "Runs code."
    ARGS_SCHEMA = BaseModel
    RETURN_DIRECT = False

    def run(self) -> str:
        return ""


class MockUnbuildableSandboxTool(MockSandboxTool):
    NAME = "run_more_code"

    def __init__(self, *args: Any, **kwargs: Any):
        raise SandboxUnavailable("host down")
