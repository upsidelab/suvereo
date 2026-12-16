from abc import ABC, abstractmethod


class BaseCommandRunner(ABC):
    """Runs a command in one sandbox through the provider's API; ``UnixSandbox`` builds every call on it."""

    ERRORS: tuple[type[Exception], ...] = ()
    """The provider's errors that mean the sandbox can't be reached."""

    @abstractmethod
    def run(
        self,
        command: list[str],
        timeout: float,
        max_output_bytes: int,
        stdin: bytes | None = None,
        workdir: str | None = None,
    ) -> tuple[int, bytes, bytes]:
        """Run the command and return its exit code, stdout and stderr, each cut after ``max_output_bytes``.

        ``stdin`` is sent framed as ``<length>\\n<bytes>``; raise ``TimeoutError`` when it runs past ``timeout`` seconds.
        """
