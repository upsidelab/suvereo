import pytest
from model_bakery import baker
from suvereo_common.sandbox import SandboxError, SandboxSpec

from agent.sandbox.spec_resolver import SandboxSpecResolver
from catalog.models import DataSet
from pecl import settings

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def limits(monkeypatch):
    monkeypatch.setattr(
        settings,
        "SANDBOX_DEFAULT_LIMITS",
        {"memory_mb": 1024, "cpus": 1.0, "workspace_mb": 256, "command_timeout_seconds": 30},
    )
    monkeypatch.setattr(
        settings,
        "SANDBOX_MAX_LIMITS",
        {"memory_mb": 4096, "cpus": 4.0, "workspace_mb": 2048, "command_timeout_seconds": 600},
    )


def test_unset_values_use_the_defaults():
    resolved = SandboxSpecResolver().resolve(baker.make(DataSet))

    assert resolved.image == "suvereo/sandbox-python"
    assert (resolved.memory_mb, resolved.cpus, resolved.workspace_mb, resolved.command_timeout_seconds) == (
        1024,
        1.0,
        256,
        30,
    )
    assert resolved.network is False


def test_requests_are_capped_at_the_instance_maximums():
    resolved = SandboxSpecResolver().resolve(baker.make(DataSet), SandboxSpec(memory_mb=10_000, cpus=2.0))

    assert resolved.memory_mb == 4096
    assert resolved.cpus == 2.0


def test_the_data_set_maximums_cap_requests_and_defaults():
    data_set = baker.make(DataSet, sandbox_max_memory_mb=512, sandbox_max_command_timeout_seconds=60)

    resolved = SandboxSpecResolver().resolve(data_set, SandboxSpec(command_timeout_seconds=300))

    assert resolved.memory_mb == 512
    assert resolved.command_timeout_seconds == 60


def test_env_is_passed_through():
    resolved = SandboxSpecResolver().resolve(baker.make(DataSet), SandboxSpec(env={"MODE": "report"}))

    assert resolved.env == {"MODE": "report"}


def test_network_access_is_refused():
    with pytest.raises(SandboxError):
        SandboxSpecResolver().resolve(baker.make(DataSet), SandboxSpec(network=True))


def test_an_unknown_template_is_refused():
    with pytest.raises(SandboxError):
        SandboxSpecResolver().resolve(baker.make(DataSet), SandboxSpec(template="missing"))


@pytest.mark.parametrize(
    "spec", [SandboxSpec(memory_mb=0), SandboxSpec(cpus=-1.0), SandboxSpec(command_timeout_seconds=0)]
)
def test_limits_of_zero_or_less_are_refused(spec):
    with pytest.raises(SandboxError):
        SandboxSpecResolver().resolve(baker.make(DataSet), spec)


def test_a_data_set_maximum_of_zero_is_refused():
    with pytest.raises(SandboxError):
        SandboxSpecResolver().resolve(baker.make(DataSet, sandbox_max_memory_mb=0))
