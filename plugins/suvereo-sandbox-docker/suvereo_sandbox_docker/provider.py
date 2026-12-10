import contextlib
import functools
import os
import time

import docker
from docker.errors import DockerException, NotFound
from docker.models.containers import Container
from docker.types import Ulimit
from suvereo_common.sandbox import BaseSandbox, BaseSandboxProvider, ResolvedSandboxResourcesConfig, SandboxUnavailable

from suvereo_sandbox_docker.container_exec import ContainerExec
from suvereo_sandbox_docker.sandbox import DockerSandbox
from suvereo_sandbox_docker.tools import SANDBOX_TOOLS

COMMAND_TIMEOUT_LABEL = "suvereo.sandbox.command_timeout"
SANDBOX_UID = 1000
PIDS_LIMIT = 128
OPEN_FILES_LIMIT = 1024
TMP_SIZE_MB = 64
PING_TIMEOUT_SECONDS = 10
PING_OUTPUT_BYTES = 4096
STARTUP_TIMEOUT_SECONDS = 30
MB = 1024 * 1024


@functools.cache
def shared_client() -> docker.DockerClient:
    return docker.from_env()


class DockerSandboxProvider(BaseSandboxProvider):
    NAME = "Docker"
    SANDBOX = DockerSandbox
    TOOLS = SANDBOX_TOOLS

    def __init__(self, client: docker.DockerClient | None = None):
        self._client = client or shared_client()
        self._runtime = os.environ.get("SANDBOX_DOCKER_RUNTIME") or None

    def create(self, resources_config: ResolvedSandboxResourcesConfig, labels: dict[str, str]) -> str:
        container = self._client.containers.create(
            resources_config.image,
            labels={**labels, COMMAND_TIMEOUT_LABEL: str(resources_config.command_timeout_seconds)},
            environment=resources_config.env,
            runtime=self._runtime,
            **self._lockdown(resources_config),
        )
        try:
            container.start()
            self._wait_until_ready(container)
            self._create_output_dir(container)
        except BaseException:
            with contextlib.suppress(DockerException):
                container.remove(force=True)
            raise
        return container.id

    def attach(self, sandbox_ref: str) -> BaseSandbox:
        container = self._client.containers.get(sandbox_ref)
        return DockerSandbox(ContainerExec(self._client, container.id), int(container.labels[COMMAND_TIMEOUT_LABEL]))

    def is_alive(self, sandbox_ref: str) -> bool:
        try:
            container = self._client.containers.get(sandbox_ref)
            return container.status == "running" and self._answers_ping(container)
        except (DockerException, OSError):
            return False

    def destroy(self, sandbox_ref: str) -> None:
        with contextlib.suppress(NotFound):
            self._client.containers.get(sandbox_ref).remove(force=True)

    def _answers_ping(self, container: Container) -> bool:
        command = ["sandboxctl", "ping"]
        exit_code, _, _ = ContainerExec(self._client, container.id).run(
            command, PING_TIMEOUT_SECONDS, PING_OUTPUT_BYTES
        )
        return exit_code == 0

    def _create_output_dir(self, container: Container) -> None:
        command = ["mkdir", "-p", DockerSandbox.OUTPUT_DIR]
        exit_code, _, stderr = ContainerExec(self._client, container.id).run(
            command, PING_TIMEOUT_SECONDS, PING_OUTPUT_BYTES
        )
        if exit_code != 0:
            raise SandboxUnavailable(
                f"The sandbox output folder couldn't be created: {stderr.decode(errors='replace')}"
            )

    def _wait_until_ready(self, container: Container) -> None:
        deadline = time.monotonic() + STARTUP_TIMEOUT_SECONDS
        last_error = None
        while time.monotonic() < deadline:
            try:
                container.reload()
                if container.status not in ("created", "running"):
                    break
                if container.status == "running" and self._answers_ping(container):
                    return
            except (DockerException, OSError) as error:
                last_error = error
            time.sleep(0.1)
        raise SandboxUnavailable(f"The sandbox did not start: container is {container.status}.") from last_error

    @staticmethod
    def _lockdown(resources_config: ResolvedSandboxResourcesConfig) -> dict:
        workspace = f"size={resources_config.workspace_mb}m,uid={SANDBOX_UID},gid={SANDBOX_UID},mode=0700"
        file_size = resources_config.workspace_mb * MB
        memory = f"{resources_config.memory_mb + resources_config.workspace_mb + TMP_SIZE_MB}m"
        return {
            "user": f"{SANDBOX_UID}:{SANDBOX_UID}",
            "network_mode": "none",
            "read_only": True,
            "tmpfs": {DockerSandbox.WORKSPACE: workspace, "/tmp": f"size={TMP_SIZE_MB}m,mode=1777"},
            "cap_drop": ["ALL"],
            "security_opt": ["no-new-privileges"],
            "mem_limit": memory,
            "memswap_limit": memory,
            "nano_cpus": int(resources_config.cpus * 1_000_000_000),
            "pids_limit": PIDS_LIMIT,
            "ulimits": [
                Ulimit(name="nofile", soft=OPEN_FILES_LIMIT, hard=OPEN_FILES_LIMIT),
                Ulimit(name="fsize", soft=file_size, hard=file_size),
            ],
        }
