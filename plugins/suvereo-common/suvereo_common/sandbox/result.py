from pydantic import BaseModel


class ExecResult(BaseModel):
    """The outcome of a command run in a sandbox."""

    exit_code: int
    stdout: str
    stderr: str
    timed_out: bool = False
    state_reset: bool = False
    """Shell and Python state was lost before this call: a new sandbox or a restarted session."""
    workspace_cleared: bool = False
    """The workspace files were lost before this call: a new sandbox with no saved workspace to restore."""


class FileInfo(BaseModel):
    """A file in the sandbox workspace."""

    path: str
    size: int
    sha256: str
