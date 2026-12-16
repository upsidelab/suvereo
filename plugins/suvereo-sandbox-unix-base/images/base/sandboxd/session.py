import contextlib
import math
import os
import secrets
import select
import signal
import subprocess
import threading
import time
from abc import ABC, abstractmethod
from typing import Any

MAX_OUTPUT_BYTES = 1_000_000
KILLED_EXIT_CODE = 137


class SessionDied(Exception):
    pass


class CallFiles:
    def __init__(self, run_dir: str):
        prefix = os.path.join(run_dir, secrets.token_hex(8))
        self.script: str = f"{prefix}.in"
        self.out: str = f"{prefix}.out"
        self.err: str = f"{prefix}.err"

    def read_output(self, path: str) -> str:
        try:
            with open(path, "rb") as file:
                content = file.read(MAX_OUTPUT_BYTES + 1)
        except FileNotFoundError:
            return ""
        text = content[:MAX_OUTPUT_BYTES].decode("utf-8", errors="replace")
        return text + "\n[output truncated]" if len(content) > MAX_OUTPUT_BYTES else text

    def remove(self) -> None:
        for path in (self.script, self.out, self.err):
            if os.path.exists(path):
                os.remove(path)


class Session(ABC):
    def __init__(self, work_dir: str, run_dir: str, interrupt_grace: float = 5.0):
        self._work_dir = work_dir
        self._run_dir = run_dir
        self._interrupt_grace = interrupt_grace
        self._token = secrets.token_hex(16)
        self._lock = threading.Lock()
        self._process: subprocess.Popen | None = None
        self._buffer = b""

    def run(self, code: str, timeout: float) -> dict[str, Any]:
        if not math.isfinite(timeout) or timeout <= 0:
            raise ValueError(f"timeout must be a positive number, got {timeout}")
        with self._lock:
            state_reset = self._ensure_running()
            os.makedirs(self._run_dir, mode=0o700, exist_ok=True)
            files = CallFiles(self._run_dir)
            try:
                with open(files.script, "w", encoding="utf-8") as script:
                    script.write(code)
                exit_code, timed_out, killed = self._execute(files, timeout)
                return {
                    "exit_code": exit_code,
                    "stdout": files.read_output(files.out),
                    "stderr": files.read_output(files.err),
                    "timed_out": timed_out,
                    "state_reset": state_reset or killed,
                }
            finally:
                files.remove()

    def stop(self) -> None:
        if self._process is not None:
            self._kill()

    @abstractmethod
    def _command(self) -> list[str]:
        pass

    @abstractmethod
    def _request(self, files: CallFiles) -> str:
        pass

    def _on_start(self) -> None:
        return None

    def _execute(self, files: CallFiles, timeout: float) -> tuple[int, bool, bool]:
        try:
            self._process.stdin.write(self._request(files).encode())
            self._process.stdin.flush()
            exit_code = self._read_status(time.monotonic() + timeout)
            if exit_code is not None:
                return exit_code, False, False
            self._signal(signal.SIGINT)
            exit_code = self._read_status(time.monotonic() + self._interrupt_grace)
            if exit_code is not None:
                return exit_code, True, False
            self._kill()
            return KILLED_EXIT_CODE, True, True
        except (SessionDied, BrokenPipeError):
            self._signal(signal.SIGKILL)
            exit_code = self._process.wait()
            self._process = None
            return exit_code if exit_code >= 0 else 128 - exit_code, False, True
        except BaseException:
            self._signal(signal.SIGKILL)
            self._process.wait()
            raise

    def _ensure_running(self) -> bool:
        if self._process is not None and self._process.poll() is None:
            return False
        died = self._process is not None
        if died:
            self._signal(signal.SIGKILL)
        self._process = subprocess.Popen(
            self._command(),
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            cwd=self._work_dir,
            env=self._environment(),
            start_new_session=True,
        )
        self._buffer = b""
        self._on_start()
        return died

    def _environment(self) -> dict[str, str]:
        return {name: value for name, value in os.environ.items() if name != "PYTHONPATH"}

    def _read_status(self, deadline: float) -> int | None:
        prefix = f"{self._token} ".encode()
        while True:
            line, _, rest = self._buffer.partition(b"\n")
            if _:
                self._buffer = rest
                if line.startswith(prefix):
                    return int(line[len(prefix) :])
                continue
            remaining = deadline - time.monotonic()
            if remaining <= 0 or not select.select([self._process.stdout], [], [], remaining)[0]:
                return None
            chunk = os.read(self._process.stdout.fileno(), 65536)
            if not chunk:
                raise SessionDied()
            self._buffer += chunk

    def _signal(self, signal_number: int) -> None:
        with contextlib.suppress(ProcessLookupError, PermissionError):
            os.killpg(self._process.pid, signal_number)

    def _kill(self) -> None:
        self._signal(signal.SIGKILL)
        self._process.wait()
        self._process = None
