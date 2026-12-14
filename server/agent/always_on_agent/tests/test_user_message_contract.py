import pytest
from django.test import override_settings
from pydantic import BaseModel
from suvereo_common.always_on_agent import BaseAlwaysOnAgentDefinition, BaseAlwaysOnEventType

from agent.always_on_agent.registry import AlwaysOnAgentDefinitionRegistry, InvalidUserMessageEventTypeError


class NoTextInput(BaseModel):
    body: str


class NumericTextInput(BaseModel):
    text: int


class NoTextUserMessage(BaseAlwaysOnEventType):
    TYPE = "user.message"
    INPUT_TYPE = NoTextInput


class NumericTextUserMessage(BaseAlwaysOnEventType):
    TYPE = "user.message"
    INPUT_TYPE = NumericTextInput


class NoTextDefinition(BaseAlwaysOnAgentDefinition):
    ALWAYS_ON_AGENT_KEY = "no-text"
    AGENT_KEY = "agent"
    NAME = "No text"
    ACCEPTED_EVENT_TYPES = [NoTextUserMessage]


class NumericTextDefinition(NoTextDefinition):
    ALWAYS_ON_AGENT_KEY = "numeric-text"
    ACCEPTED_EVENT_TYPES = [NumericTextUserMessage]


MODULE = "agent.always_on_agent.tests.test_user_message_contract"


@pytest.mark.parametrize("definition", ["NoTextDefinition", "NumericTextDefinition"])
def test_user_message_without_a_text_string_is_rejected(definition):
    with override_settings(AVAILABLE_ALWAYS_ON_AGENT_DEFINITIONS=[f"{MODULE}.{definition}"]):
        with pytest.raises(InvalidUserMessageEventTypeError):
            AlwaysOnAgentDefinitionRegistry().get_all()


def test_the_shipped_user_message_event_type_is_accepted():
    with override_settings(
        AVAILABLE_ALWAYS_ON_AGENT_DEFINITIONS=["agent.always_on_agent.tests.fake_agent.FakeAlwaysOnAgentDefinition"]
    ):
        assert len(AlwaysOnAgentDefinitionRegistry().get_all()) == 1
