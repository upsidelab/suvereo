import pytest
from django.test import override_settings
from model_bakery import baker

from agent.always_on_agent.services import AlwaysOnAgentService
from agent.always_on_agent.tests.fake_agent import FakeAlwaysOnAgentDefinition
from agent.models import Agent

DEFINITION_PATH = "agent.always_on_agent.tests.fake_agent.FakeAlwaysOnAgentDefinition"


@pytest.fixture
def fake_definition_registered():
    with override_settings(AVAILABLE_ALWAYS_ON_AGENT_DEFINITIONS=[DEFINITION_PATH]):
        yield


@pytest.fixture
def agent(data_set):
    return baker.make(Agent, dataset=data_set, agent_type=FakeAlwaysOnAgentDefinition.AGENT_KEY, config={})


@pytest.fixture
def instance(agent, user, fake_definition_registered):
    return AlwaysOnAgentService().start_instance(agent, user, FakeAlwaysOnAgentDefinition.ALWAYS_ON_AGENT_KEY)
