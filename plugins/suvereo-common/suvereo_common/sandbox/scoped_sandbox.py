from typing import Any

from suvereo_common.sandbox.result import ExecResult, FileInfo
from suvereo_common.sandbox.sandbox import BaseSandbox
from suvereo_common.sandbox.service import BaseSandboxService


class ScopedSandbox(BaseSandbox):
    """A scope's sandbox, fetched from the service on every call.

    Nothing starts until the first call, and each call marks the sandbox as used, so an idle
    one gets released and the next call starts a new one.
    """

    def __init__(self, service: BaseSandboxService, data_set_id: Any, scope: str):
        self._service = service
        self._data_set_id = data_set_id
        self._scope = scope

    def shell(self, command: str, timeout: int | None = None) -> ExecResult:
        """Run a command in the scope's persistent bash session."""
        return self._current_sandbox().shell(command, timeout)

    def python(self, code: str, timeout: int | None = None) -> ExecResult:
        """Run code in the scope's persistent Python session."""
        return self._current_sandbox().python(code, timeout)

    def exec(self, command: str, timeout: int | None = None, cwd: str = "/workspace") -> ExecResult:
        """Run a one-off process in the scope's sandbox."""
        return self._current_sandbox().exec(command, timeout, cwd)

    def put_file(self, path: str, content: bytes) -> None:
        """Write a file into the scope's sandbox."""
        self._current_sandbox().put_file(path, content)

    def get_file(self, path: str) -> bytes:
        """Read a file from the scope's sandbox."""
        return self._current_sandbox().get_file(path)

    def list_files(self, path: str = "/workspace") -> list[FileInfo]:
        """List the files under a path in the scope's sandbox."""
        return self._current_sandbox().list_files(path)

    def _current_sandbox(self) -> BaseSandbox:
        return self._service.get(self._data_set_id, self._scope)
