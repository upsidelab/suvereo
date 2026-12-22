from unittest.mock import patch

import pytest
from django.urls import reverse
from model_bakery import baker
from suvereo_common.agentic_execution import BaseAgenticExecutionDefinition, ExecutionInputType

from account.tests.helpers import client_for
from agent.agentic_execution.registry import AgenticExecutionDefinitionRegistry
from agent.models import Agent, AgenticExecution, Conversation

pytestmark = pytest.mark.django_db

HERE = "agent.agentic_execution.tests.test_execution_name"


class SummaryInput(ExecutionInputType):
    text: str


class SummaryExecution(BaseAgenticExecutionDefinition):
    EXECUTION_KEY = "summary"
    AGENT_KEY = "summary-agent"
    NAME = "Patient summary"
    INPUT_TYPE = SummaryInput

    def execute(self, input_data: SummaryInput, conversation: object) -> str:
        return "{}"


class SameKeyExecution(SummaryExecution):
    NAME = "Registered second"


@pytest.fixture(autouse=True)
def definitions(settings):
    settings.AVAILABLE_AGENTIC_EXECUTION_DEFINITIONS = [f"{HERE}.SummaryExecution"]
    return settings


def _run(user, data_set, execution_key: str) -> AgenticExecution:
    agent = baker.make(Agent, dataset=data_set)
    conversation = baker.make(Conversation, user=user, agent=agent, data_set=data_set)
    return baker.make(AgenticExecution, agent=agent, conversation=conversation, execution_key=execution_key, input={})


def _detail(user, run: AgenticExecution) -> dict:
    return client_for(user).get(reverse("agentic-execution-detail", kwargs={"pk": run.pk})).data


class TestExecutionName:
    def test_a_run_carries_its_definitions_name(self, user, data_set):
        run = _run(user, data_set, "summary")

        data = _detail(user, run)

        assert data["execution_name"] == "Patient summary"
        assert data["execution_key"] == "summary"

    def test_falls_back_to_the_key_when_the_definition_is_gone(self, user, data_set):
        run = _run(user, data_set, "retired")

        assert _detail(user, run)["execution_name"] == "retired"

    def test_a_definition_that_fails_to_load_does_not_break_the_runs(self, user, data_set, definitions):
        definitions.AVAILABLE_AGENTIC_EXECUTION_DEFINITIONS = ["uninstalled.plugin.Gone", f"{HERE}.SummaryExecution"]
        run = _run(user, data_set, "summary")

        response = client_for(user).get(reverse("agentic-execution-list"))

        assert response.status_code == 200
        assert response.data["results"][0]["execution_name"] == "Patient summary"
        assert _detail(user, run)["execution_name"] == "Patient summary"

    def test_with_a_duplicate_key_the_first_definition_names_the_run_as_it_runs_it(self, definitions):
        definitions.AVAILABLE_AGENTIC_EXECUTION_DEFINITIONS = [f"{HERE}.SummaryExecution", f"{HERE}.SameKeyExecution"]
        registry = AgenticExecutionDefinitionRegistry()

        assert registry.names_by_key()["summary"] == registry.get_by_key("summary").NAME == "Patient summary"

    def test_the_list_reads_the_registry_once(self, user, data_set):
        for _ in range(3):
            _run(user, data_set, "summary")

        with patch.object(
            AgenticExecutionDefinitionRegistry, "names_by_key", return_value={"summary": "Patient summary"}
        ) as names_by_key:
            response = client_for(user).get(reverse("agentic-execution-list"))

        assert [row["execution_name"] for row in response.data["results"]] == ["Patient summary"] * 3
        assert names_by_key.call_count == 1
