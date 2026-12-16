import subprocess
from pathlib import Path

import django
import docker
import pytest
from django.conf import settings
from docker.errors import DockerException

if not settings.configured:
    settings.configure(INSTALLED_APPS=[], DATABASES={})
    django.setup()

from suvereo_common.sandbox import ResolvedSandboxResourcesConfig  # noqa: E402
from suvereo_sandbox_docker import DockerSandboxProvider  # noqa: E402
from suvereo_sandbox_unix_base import PYTHON_DATA_TEMPLATE  # noqa: E402

IMAGES = Path(__file__).resolve().parents[2] / "suvereo-sandbox-unix-base" / "images"
BASE_IMAGE = "suvereo/sandbox-base"
LABELS = {"suvereo.sandbox": "1", "suvereo.scope": "test"}


@pytest.fixture(scope="session")
def client():
    try:
        client = docker.from_env()
        client.ping()
    except DockerException:
        pytest.skip("These tests need Docker.")
    _build(IMAGES / "base", BASE_IMAGE)
    return client


@pytest.fixture(scope="session")
def python_data_image(client):
    _build(IMAGES / "python", PYTHON_DATA_TEMPLATE.image, f"BASE_IMAGE={BASE_IMAGE}")
    return PYTHON_DATA_TEMPLATE.image


def _build(context: Path, tag: str, *build_args: str) -> None:
    arguments = [argument for build_arg in build_args for argument in ("--build-arg", build_arg)]
    subprocess.run(["docker", "build", "-q", "-t", tag, *arguments, str(context)], check=True, capture_output=True)


@pytest.fixture
def provider(client):
    return DockerSandboxProvider(client)


def resources_config(
    image: str = BASE_IMAGE, command_timeout_seconds: int = 3, memory_mb: int = 256
) -> ResolvedSandboxResourcesConfig:
    return ResolvedSandboxResourcesConfig(
        image=image,
        memory_mb=memory_mb,
        cpus=0.5,
        workspace_mb=32,
        command_timeout_seconds=command_timeout_seconds,
        network=False,
    )


@pytest.fixture
def sandbox_ref(provider):
    sandbox_ref = provider.create(resources_config(), LABELS)
    yield sandbox_ref
    provider.destroy(sandbox_ref)
