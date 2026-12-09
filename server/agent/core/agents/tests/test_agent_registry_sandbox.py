from unittest.mock import MagicMock, patch

import pytest
from suvereo_common.agents import BaseAgent

from agent.core.registries.agents.agent_registry import AgentRegistry
from agent.sandbox.services import SandboxService


class StubAgent(BaseAgent):
    SYSTEM_PROMPT = "prompt"

    def get_answer(self, input_text: str) -> str:
        return ""


@pytest.mark.parametrize(("sandbox_enabled", "sandbox_service"), [(True, SandboxService), (False, None)])
def test_the_agent_gets_the_sandbox_only_when_its_switch_is_on(sandbox_enabled, sandbox_service):
    conversation = MagicMock(id=1, agent=MagicMock(sandbox_enabled=sandbox_enabled))
    with (
        patch.object(AgentRegistry, "get_agent_class_by_type", return_value=StubAgent),
        patch("agent.core.registries.agents.agent_registry.AgentBuilder") as builder,
    ):
        AgentRegistry().get_conversation_agent(conversation, streaming=False)

    assert builder.call_args.kwargs["config"].sandbox_service is sandbox_service
