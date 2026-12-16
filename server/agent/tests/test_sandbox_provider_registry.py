import pytest
from model_bakery import baker
from suvereo_common.sandbox import BaseSandbox, BaseSandboxProvider, ResolvedSandboxSpec, SandboxDisabled

from agent.core.registries.sandboxes import SandboxProviderRegistry
from catalog.models import DataSet
from pecl import settings

pytestmark = pytest.mark.django_db


class FakeSandboxProvider(BaseSandboxProvider):
    NAME = "Fake"

    def create(self, spec: ResolvedSandboxSpec, labels: dict[str, str]) -> str:
        return "ref"

    def attach(self, sandbox_ref: str) -> BaseSandbox:
        raise NotImplementedError()

    def is_alive(self, sandbox_ref: str) -> bool:
        return True

    def destroy(self, sandbox_ref: str) -> None:
        pass


@pytest.fixture(autouse=True)
def sandbox_providers(monkeypatch):
    monkeypatch.setattr(settings, "SANDBOX_PROVIDERS", [f"{__name__}.FakeSandboxProvider"])


def test_lists_the_provider_names_from_settings():
    assert SandboxProviderRegistry().provider_names() == ["Fake"]


def test_returns_an_instance_of_the_data_sets_provider():
    data_set = baker.make(DataSet, sandbox_provider="Fake")

    assert isinstance(SandboxProviderRegistry().provider_for_dataset(data_set.id), FakeSandboxProvider)


def test_a_data_set_without_a_provider_has_sandboxing_disabled():
    data_set = baker.make(DataSet, sandbox_provider="")

    with pytest.raises(SandboxDisabled):
        SandboxProviderRegistry().provider_for_dataset(data_set.id)
