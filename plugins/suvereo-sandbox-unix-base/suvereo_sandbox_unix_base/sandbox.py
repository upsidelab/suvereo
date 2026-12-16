import json
import time

from suvereo_common.sandbox import BaseSandbox, ExecResult, FileInfo, SandboxError, SandboxUnavailable

from suvereo_sandbox_unix_base.command_runner import BaseCommandRunner

INTERRUPT_GRACE_SECONDS = 5
TRANSPORT_MARGIN_SECONDS = 10
FILE_TRANSFER_TIMEOUT_SECONDS = 120
EXEC_OUTPUT_LIMIT_BYTES = 1_000_000
FILE_SIZE_LIMIT_BYTES = 100_000_000
SESSION_RESPONSE_LIMIT_BYTES = 100_000_000
TIMEOUT_EXIT_CODES = (124, 137)


class UnixSandbox(BaseSandbox):
    """A sandbox running the images in this package: shell, Python and file calls go through ``sandboxctl``."""

    WORKSPACE = "/workspace"
    INPUT_DIR = f"{WORKSPACE}/inputs"
    OUTPUT_DIR = f"{WORKSPACE}/output"
    STATE_DIR = f"{WORKSPACE}/.suvereo"

    def __init__(self, runner: BaseCommandRunner, command_timeout: int):
        self._runner = runner
        self._command_timeout = command_timeout

    def shell(self, command: str, timeout: int | None = None) -> ExecResult:
        return self._run_in_session("shell", command, timeout)

    def python(self, code: str, timeout: int | None = None) -> ExecResult:
        return self._run_in_session("python", code, timeout)

    def exec(self, command: str, timeout: int | None = None, cwd: str | None = None) -> ExecResult:
        seconds = self._timeout(timeout)
        command_line = ["timeout", "-k", str(INTERRUPT_GRACE_SECONDS), str(seconds), "bash", "-c", command]
        started = time.monotonic()
        exit_code, stdout, stderr = self._run(
            command_line, self._transport_timeout(seconds), EXEC_OUTPUT_LIMIT_BYTES, workdir=cwd or self.WORKSPACE
        )
        return ExecResult(
            exit_code=exit_code,
            stdout=self._truncated(stdout),
            stderr=self._truncated(stderr),
            timed_out=exit_code in TIMEOUT_EXIT_CODES and time.monotonic() - started >= seconds,
        )

    def put_file(self, path: str, content: bytes) -> None:
        self._run_file_command(["put", path], stdin=content)

    def get_file(self, path: str) -> bytes:
        content = self._run_file_command(["get", path])
        if len(content) > FILE_SIZE_LIMIT_BYTES:
            raise SandboxError(f"{path} is larger than {FILE_SIZE_LIMIT_BYTES // 1_000_000} MB.")
        return content

    def list_files(self, path: str | None = None) -> list[FileInfo]:
        return [FileInfo(**file) for file in json.loads(self._run_file_command(["list", path or self.WORKSPACE]))]

    def _run_in_session(self, session: str, code: str, timeout: int | None) -> ExecResult:
        seconds = self._timeout(timeout)
        command = ["sandboxctl", session, "--timeout", str(seconds)]
        exit_code, stdout, stderr = self._run(
            command, self._transport_timeout(seconds), SESSION_RESPONSE_LIMIT_BYTES, stdin=code.encode()
        )
        if exit_code != 0:
            reason = (stderr or stdout).decode(errors="replace").strip()
            raise SandboxUnavailable(f"The sandbox could not run the code: {reason}")
        return ExecResult(**json.loads(stdout))

    def _run_file_command(self, arguments: list[str], stdin: bytes | None = None) -> bytes:
        exit_code, stdout, stderr = self._run(
            ["sandboxctl", *arguments], FILE_TRANSFER_TIMEOUT_SECONDS, FILE_SIZE_LIMIT_BYTES, stdin=stdin
        )
        if exit_code != 0:
            raise SandboxError(stderr.decode(errors="replace").strip())
        return stdout

    def _run(
        self,
        command: list[str],
        timeout: float,
        max_output_bytes: int,
        stdin: bytes | None = None,
        workdir: str | None = None,
    ) -> tuple[int, bytes, bytes]:
        try:
            return self._runner.run(command, timeout, max_output_bytes, stdin=stdin, workdir=workdir)
        except (*self._runner.ERRORS, OSError) as error:
            raise SandboxUnavailable(f"The sandbox is unreachable: {error}") from error

    def _timeout(self, timeout: int | None) -> int:
        if timeout is None:
            return self._command_timeout
        if timeout <= 0:
            raise SandboxError(f"The timeout must be a positive number of seconds, got {timeout}.")
        return min(timeout, self._command_timeout)

    @staticmethod
    def _truncated(output: bytes) -> str:
        text = output[:EXEC_OUTPUT_LIMIT_BYTES].decode("utf-8", errors="replace")
        return text + "\n[output truncated]" if len(output) > EXEC_OUTPUT_LIMIT_BYTES else text

    @staticmethod
    def _transport_timeout(seconds: int) -> int:
        return seconds + INTERRUPT_GRACE_SECONDS + TRANSPORT_MARGIN_SECONDS
