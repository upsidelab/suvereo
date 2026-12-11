from functools import cached_property
from typing import Any

from suvereo_common.sandbox.result import ExecResult, FileInfo
from suvereo_common.sandbox.sandbox import BaseSandbox
from suvereo_common.sandbox.service import BaseSandboxService


class ScopedSandbox(BaseSandbox):
    """A scope's sandbox, fetched from the service on every call.

    Nothing starts until the first call, and each call marks the sandbox as used, so an idle
    one gets released and the next call starts a new one. The first shell or Python result after
    a restart says so. The folder constants come from the provider's sandbox class, also without
    starting a sandbox.
    """

    def __init__(self, service: BaseSandboxService, data_set_id: Any, scope: str):
        self._service = service
        self._data_set_id = data_set_id
        self._scope = scope

    @property
    def WORKSPACE(self) -> str:  # noqa: N802
        """The workspace folder of the provider's sandbox."""
        return self._sandbox_class.WORKSPACE

    @property
    def INPUT_DIR(self) -> str:  # noqa: N802
        """The input folder of the provider's sandbox."""
        return self._sandbox_class.INPUT_DIR

    @property
    def OUTPUT_DIR(self) -> str:  # noqa: N802
        """The output folder of the provider's sandbox."""
        return self._sandbox_class.OUTPUT_DIR

    @property
    def STATE_DIR(self) -> str:  # noqa: N802
        """The tools' state folder of the provider's sandbox."""
        return self._sandbox_class.STATE_DIR

    def shell(self, command: str, timeout: int | None = None) -> ExecResult:
        """Run a command in the scope's persistent bash session."""
        return self._service.report_reset(
            self._data_set_id, self._scope, self._current_sandbox().shell(command, timeout)
        )

    def python(self, code: str, timeout: int | None = None) -> ExecResult:
        """Run code in the scope's persistent Python session."""
        return self._service.report_reset(self._data_set_id, self._scope, self._current_sandbox().python(code, timeout))

    def exec(self, command: str, timeout: int | None = None, cwd: str | None = None) -> ExecResult:
        """Run a one-off process in the scope's sandbox."""
        return self._current_sandbox().exec(command, timeout, cwd)

    def put_file(self, path: str, content: bytes) -> None:
        """Write a file into the scope's sandbox."""
        self._current_sandbox().put_file(path, content)

    def get_file(self, path: str) -> bytes:
        """Read a file from the scope's sandbox."""
        return self._current_sandbox().get_file(path)

    def list_files(self, path: str | None = None) -> list[FileInfo]:
        """List the files under a path in the scope's sandbox."""
        return self._current_sandbox().list_files(path)

    @cached_property
    def _sandbox_class(self) -> type[BaseSandbox]:
        return self._service.sandbox_class(self._data_set_id)

    def _current_sandbox(self) -> BaseSandbox:
        return self._service.get(self._data_set_id, self._scope)
