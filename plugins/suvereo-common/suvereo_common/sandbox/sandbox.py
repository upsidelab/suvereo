from abc import ABC, abstractmethod

from suvereo_common.sandbox.result import ExecResult, FileInfo


class BaseSandbox(ABC):
    """An isolated environment that runs code, with persistent shell and Python sessions and a /workspace folder."""

    @abstractmethod
    def shell(self, command: str, timeout: int | None = None) -> ExecResult:
        """Run a command in the persistent bash session; cwd, env vars and functions carry over between calls."""

    @abstractmethod
    def python(self, code: str, timeout: int | None = None) -> ExecResult:
        """Run code in the persistent Python session; variables and imports carry over between calls."""

    @abstractmethod
    def exec(self, command: str, timeout: int | None = None, cwd: str = "/workspace") -> ExecResult:
        """Run a one-off process with no session state."""

    @abstractmethod
    def put_file(self, path: str, content: bytes) -> None:
        """Write a file into the sandbox."""

    @abstractmethod
    def get_file(self, path: str) -> bytes:
        """Read a file from the sandbox."""

    @abstractmethod
    def list_files(self, path: str = "/workspace") -> list[FileInfo]:
        """List the files under a path, recursively, with their sizes and hashes."""
