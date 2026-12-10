import shlex

from pydantic import BaseModel, Field
from suvereo_agent_tools import BaseSandboxTool

from suvereo_sandbox_docker.sandbox import DockerSandbox

DEFAULT_LINE_LIMIT = 200
MAX_LINE_LIMIT = 1000
PRINT_LINES = 'NR >= first && NR <= last { printf "%d\\t%s\\n", NR, $0 } END { printf "[%d lines in total]\\n", NR }'


class ReadFileToolInput(BaseModel):
    path: str = Field(description=f"Path of a text file in the sandbox, e.g. {DockerSandbox.WORKSPACE}/data.csv.")
    offset: int = Field(default=1, ge=1, description="First line to read, counted from 1.")
    limit: int = Field(default=DEFAULT_LINE_LIMIT, ge=1, le=MAX_LINE_LIMIT, description="How many lines to read.")


class ReadFileTool(BaseSandboxTool):
    SANDBOX = DockerSandbox
    NAME = "read_file"
    DESCRIPTION = (
        f"Read a text file in the sandbox, {DEFAULT_LINE_LIMIT} lines at a time, with line numbers and the total "
        "number of lines. Use offset to read further. Use it instead of cat, which floods the output on big files."
    )
    ARGS_SCHEMA = ReadFileToolInput
    RETURN_DIRECT = False
    CONFIGURATION_ARGS = None

    def run(self, path: str, offset: int = 1, limit: int = DEFAULT_LINE_LIMIT) -> str:
        last = offset + limit - 1
        command = f"awk -v first={offset} -v last={last} {shlex.quote(PRINT_LINES)} {shlex.quote(path)}"
        return self._run_in_sandbox(lambda sandbox: sandbox.exec(command))
