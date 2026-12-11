import pytest
from model_bakery import baker

from agent.sandbox.tests.sandbox_mocks import MockSandboxProvider
from catalog.models import DataSet
from pecl import settings


@pytest.fixture(autouse=True)
def mock_sandbox_setup(monkeypatch):
    MockSandboxProvider.reset()
    monkeypatch.setattr(
        settings,
        "SANDBOX_PROVIDERS",
        [
            "agent.sandbox.tests.sandbox_mocks.MockSandboxProvider",
            "agent.sandbox.tests.sandbox_mocks.MockUnconfiguredSandboxProvider",
            "agent.sandbox.tests.sandbox_mocks.MockSandboxlessProvider",
        ],
    )
    monkeypatch.setattr(settings, "SANDBOX_TEMPLATES", ["agent.sandbox.tests.sandbox_mocks.MOCK_TEMPLATE"])
    monkeypatch.setattr(settings, "SANDBOX_DEFAULT_TEMPLATE", "python-data")


@pytest.fixture
def provider():
    return MockSandboxProvider


@pytest.fixture
def sandbox_data_set():
    return baker.make(DataSet, sandbox_provider="Mock")
