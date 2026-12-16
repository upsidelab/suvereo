import selectors
import socket
import struct
import time

import docker
from docker.errors import DockerException
from suvereo_sandbox_unix_base import BaseCommandRunner

FRAME_HEADER_SIZE = 8
STDERR_STREAM = 2


class ContainerExec(BaseCommandRunner):
    ERRORS = (DockerException,)

    def __init__(self, client: docker.DockerClient, container_id: str):
        self._api = client.api
        self._container_id = container_id

    def run(
        self,
        command: list[str],
        timeout: float,
        max_output_bytes: int,
        stdin: bytes | None = None,
        workdir: str | None = None,
    ) -> tuple[int, bytes, bytes]:
        deadline = time.monotonic() + timeout
        exec_id = self._api.exec_create(self._container_id, command, stdin=stdin is not None, workdir=workdir)["Id"]
        connection = self._api.exec_start(exec_id, socket=True)
        raw_socket = getattr(connection, "_sock", connection)
        try:
            if stdin is not None:
                raw_socket.settimeout(timeout)
                raw_socket.sendall(f"{len(stdin)}\n".encode() + stdin)
            stdout, stderr = self._read_output(raw_socket, deadline, max_output_bytes)
        finally:
            connection.close()
        return self._api.exec_inspect(exec_id)["ExitCode"], stdout, stderr

    @classmethod
    def _read_output(cls, raw_socket: socket.socket, deadline: float, max_output_bytes: int) -> tuple[bytes, bytes]:
        stdout, stderr = bytearray(), bytearray()
        buffer = bytearray()
        with selectors.DefaultSelector() as selector:
            selector.register(raw_socket, selectors.EVENT_READ)
            while chunk := cls._receive(raw_socket, selector, deadline):
                buffer += chunk
                while len(buffer) >= FRAME_HEADER_SIZE:
                    size = struct.unpack(">I", buffer[4:FRAME_HEADER_SIZE])[0]
                    if len(buffer) < FRAME_HEADER_SIZE + size:
                        break
                    stream = stderr if buffer[0] == STDERR_STREAM else stdout
                    room = max(max_output_bytes + 1 - len(stream), 0)
                    stream += buffer[FRAME_HEADER_SIZE : FRAME_HEADER_SIZE + min(size, room)]
                    del buffer[: FRAME_HEADER_SIZE + size]
        return bytes(stdout), bytes(stderr)

    @staticmethod
    def _receive(raw_socket: socket.socket, selector: selectors.BaseSelector, deadline: float) -> bytes:
        remaining = deadline - time.monotonic()
        pending = getattr(raw_socket, "pending", lambda: 0)()
        if not pending and (remaining <= 0 or not selector.select(remaining)):
            raise TimeoutError("The sandbox did not answer in time.")
        return raw_socket.recv(65536)
