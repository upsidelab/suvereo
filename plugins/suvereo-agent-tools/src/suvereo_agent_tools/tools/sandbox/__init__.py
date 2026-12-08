from suvereo_common.config import FileToolConfig

from .base_sandbox_tool import BaseSandboxTool
from .job_status_tool import JobStatusTool
from .read_file_tool import ReadFileTool
from .run_python_tool import RunPythonTool
from .run_shell_tool import RunShellTool
from .start_job_tool import StartJobTool
from .stop_job_tool import StopJobTool
from .write_file_tool import WriteFileTool

SANDBOX_TOOLS = [FileToolConfig(tool_class=RunPythonTool), FileToolConfig(tool_class=RunShellTool)]
SANDBOX_FULL_TOOLS = [
    *SANDBOX_TOOLS,
    *[
        FileToolConfig(tool_class=tool_class)
        for tool_class in (ReadFileTool, WriteFileTool, StartJobTool, JobStatusTool, StopJobTool)
    ],
]

__all__ = [
    "SANDBOX_FULL_TOOLS",
    "SANDBOX_TOOLS",
    "BaseSandboxTool",
    "JobStatusTool",
    "ReadFileTool",
    "RunPythonTool",
    "RunShellTool",
    "StartJobTool",
    "StopJobTool",
    "WriteFileTool",
]
