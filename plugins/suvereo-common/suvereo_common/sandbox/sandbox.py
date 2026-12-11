from abc import ABC, abstractmethod

from suvereo_common.sandbox.result import ExecResult, FileInfo


class BaseSandbox(ABC):
    """An isolated environment that runs code, with persistent shell and Python sessions and a workspace folder."""

    WORKSPACE: str
    """Folder the sessions start in; the sandbox's files live under it."""
    INPUT_DIR: str
    """Folder tools copy the files the user sent into."""
    OUTPUT_DIR: str
    """Folder whose new or changed files tools send to the user."""
    STATE_DIR: str
    """Folder for the tools' own state, such as the list of files already sent."""

    @abstractmethod
    def shell(self, command: str, timeout: int | None = None) -> ExecResult:
        """Run a command in the persistent shell session; cwd, env vars and functions carry over between calls."""

    @abstractmethod
    def python(self, code: str, timeout: int | None = None) -> ExecResult:
        """Run code in the persistent Python session; variables and imports carry over between calls."""

    @abstractmethod
    def exec(self, command: str, timeout: int | None = None, cwd: str | None = None) -> ExecResult:
        """Run a one-off process with no session state, in `cwd` or the workspace."""

    @abstractmethod
    def put_file(self, path: str, content: bytes) -> None:
        """Write a file into the sandbox."""

    @abstractmethod
    def get_file(self, path: str) -> bytes:
        """Read a file from the sandbox."""

    @abstractmethod
    def list_files(self, path: str | None = None) -> list[FileInfo]:
        """List the files under a path or the workspace, recursively, with their sizes and hashes."""
