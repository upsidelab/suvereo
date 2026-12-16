import pytest
from suvereo_common.sandbox import SandboxError, SandboxResourcesConfig

from agent.sandbox.resources_config_resolver import SandboxResourcesConfigResolver
from pecl import settings


@pytest.fixture(autouse=True)
def resources(monkeypatch):
    monkeypatch.setattr(
        settings,
        "SANDBOX_DEFAULT_RESOURCES",
        {"memory_mb": 1024, "cpus": 1.0, "workspace_mb": 256, "command_timeout_seconds": 30},
    )
    monkeypatch.setattr(
        settings,
        "SANDBOX_MAX_RESOURCES",
        {"memory_mb": 4096, "cpus": 4.0, "workspace_mb": 2048, "command_timeout_seconds": 600},
    )


def test_unset_values_use_the_defaults():
    resolved = SandboxResourcesConfigResolver().resolve()

    assert resolved.image == "suvereo/sandbox-python"
    assert (resolved.memory_mb, resolved.cpus, resolved.workspace_mb, resolved.command_timeout_seconds) == (
        1024,
        1.0,
        256,
        30,
    )
    assert resolved.network is False


def test_requests_are_capped_at_the_maximums():
    resolved = SandboxResourcesConfigResolver().resolve(SandboxResourcesConfig(memory_mb=10_000, cpus=2.0))

    assert resolved.memory_mb == 4096
    assert resolved.cpus == 2.0


def test_env_is_passed_through():
    resolved = SandboxResourcesConfigResolver().resolve(SandboxResourcesConfig(env={"MODE": "report"}))

    assert resolved.env == {"MODE": "report"}


def test_network_access_is_refused():
    with pytest.raises(SandboxError):
        SandboxResourcesConfigResolver().resolve(SandboxResourcesConfig(network=True))


def test_an_unknown_template_is_refused():
    with pytest.raises(SandboxError):
        SandboxResourcesConfigResolver().resolve(SandboxResourcesConfig(template="missing"))


@pytest.mark.parametrize(
    "requested",
    [
        SandboxResourcesConfig(memory_mb=0),
        SandboxResourcesConfig(cpus=-1.0),
        SandboxResourcesConfig(command_timeout_seconds=0),
    ],
)
def test_resources_of_zero_or_less_are_refused(requested):
    with pytest.raises(SandboxError):
        SandboxResourcesConfigResolver().resolve(requested)
