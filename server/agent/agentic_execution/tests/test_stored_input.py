from datetime import date
from decimal import Decimal
from enum import Enum
from unittest.mock import MagicMock, patch
from uuid import UUID

import pytest
from django.urls import reverse
from model_bakery import baker
from pydantic import (
    AliasChoices,
    AliasPath,
    BaseModel,
    Field,
    HttpUrl,
    Secret,
    SecretStr,
    create_model,
    field_validator,
    model_validator,
)
from suvereo_common.agentic_execution import BaseAgenticExecutionDefinition, ExecutionInputType, ExecutionResult

from agent.agentic_execution.registry import AgenticExecutionDefinitionRegistry
from agent.agentic_execution.tasks import run_agentic_execution_task
from agent.models import Agent, AgenticExecution

pytestmark = pytest.mark.django_db


class Priority(Enum):
    HIGH = "high"


class RecordingExecution(BaseAgenticExecutionDefinition):
    EXECUTION_KEY = "typed"
    AGENT_KEY = "typed-agent"
    NAME = "Typed"

    received = MagicMock()

    def run(self, input_data, conversation, attempt_observer=None):
        self.received(input_data)
        return ExecutionResult(success=True, output={})

    def execute(self, input_data, conversation):
        raise NotImplementedError


@pytest.fixture
def agent(data_set):
    return baker.make(Agent, dataset=data_set, agent_type="typed-agent")


@pytest.fixture
def post_start(admin_api_client, agent):
    def post(input_type: type[ExecutionInputType], sent: dict):
        with patch.multiple(RecordingExecution, INPUT_TYPE=input_type):
            return admin_api_client.post(
                reverse("agentic-execution-start", kwargs={"agent_id": agent.id}),
                {"execution_key": "typed", "input": sent},
                format="json",
            )

    with patch.object(AgenticExecutionDefinitionRegistry, "get_all", return_value=[RecordingExecution]):
        yield post


@pytest.fixture
def start(post_start):
    def start_run(input_type: type[ExecutionInputType], sent: dict) -> AgenticExecution:
        response = post_start(input_type, sent)
        assert response.status_code == 202, response.data
        return AgenticExecution.objects.get(id=response.data["id"])

    return start_run


def _received_by_the_worker(run: AgenticExecution, input_type: type[ExecutionInputType]) -> ExecutionInputType:
    with (
        patch.object(AgenticExecutionDefinitionRegistry, "get_all", return_value=[RecordingExecution]),
        patch.multiple(RecordingExecution, INPUT_TYPE=input_type, received=MagicMock()),
    ):
        run_agentic_execution_task(run.pk)
        return RecordingExecution.received.call_args.args[0]


@pytest.mark.parametrize(
    ("field_type", "value"),
    [
        (date, "2026-11-23"),
        (Decimal, "1.50"),
        (UUID, "3fa85f64-5717-4562-b3fc-2c963f66afa6"),
        (HttpUrl, "https://example.com/"),
        (set[str], ["a"]),
        (Priority, "high"),
    ],
)
def test_input_is_stored_as_json_that_the_run_can_read_back(start, field_type, value):
    input_type = create_model("TypedInput", __base__=ExecutionInputType, field=(field_type, ...))

    run = start(input_type, {"field": value})

    assert run.input == {"field": value}
    assert _received_by_the_worker(run, input_type) == input_type(field=value)


@pytest.mark.parametrize(
    ("field", "config", "sent"),
    [
        (Field(alias="when"), {}, {"when": "2026-11-23"}),
        (Field(validation_alias="when"), {}, {"when": "2026-11-23"}),
        (Field(validation_alias=AliasChoices("when", "on")), {}, {"on": "2026-11-23"}),
        (Field(validation_alias=AliasPath("visit", "days", 0)), {}, {"visit": {"days": ["2026-11-23"]}}),
        (Field(serialization_alias="when"), {}, {"day": "2026-11-23"}),
        (Field(serialization_alias="when"), {"serialize_by_alias": True}, {"day": "2026-11-23"}),
        (Field(alias="when", serialization_alias="on"), {"serialize_by_alias": True}, {"when": "2026-11-23"}),
        (Field(alias="when"), {"populate_by_name": True}, {"day": "2026-11-23"}),
        (Field(alias="when"), {"populate_by_name": True}, {"when": "2026-11-23"}),
    ],
)
def test_an_aliased_field_is_stored_as_it_was_sent(start, field, config, sent):
    class AliasedInput(ExecutionInputType):
        model_config = config

        day: date = field

    run = start(AliasedInput, sent)

    assert run.input == sent
    assert _received_by_the_worker(run, AliasedInput).day == date(2026, 11, 23)


def test_fields_with_crossed_aliases_keep_their_values(start):
    class CrossedInput(ExecutionInputType):
        first: int = Field(alias="second")
        second: int = Field(alias="first")

    received = _received_by_the_worker(start(CrossedInput, {"second": 1, "first": 2}), CrossedInput)

    assert (received.first, received.second) == (1, 2)


def test_a_default_that_the_json_form_could_not_give_back_reaches_the_run(start):
    class StrictInput(ExecutionInputType):
        model_config = {"strict": True}

        day: date = date(2026, 11, 23)

    run = start(StrictInput, {})

    assert run.input == {}
    assert _received_by_the_worker(run, StrictInput).day == date(2026, 11, 23)


def test_a_list_that_a_validator_sorts_is_stored_in_the_order_it_was_sent(start):
    class Item(BaseModel):
        quantity: int

    class SortedInput(ExecutionInputType):
        items: list[Item]

        @field_validator("items")
        @classmethod
        def sort(cls, items: list[Item]) -> list[Item]:
            return sorted(items, key=lambda item: item.quantity)

    run = start(SortedInput, {"items": [{"quantity": 3}, {"quantity": 1}]})

    assert run.input == {"items": [{"quantity": 3}, {"quantity": 1}]}
    assert [item.quantity for item in _received_by_the_worker(run, SortedInput).items] == [1, 3]


def test_a_validator_that_changes_its_data_does_not_change_what_is_stored(start):
    class Legacy(BaseModel):
        name: str

        @model_validator(mode="before")
        @classmethod
        def rename(cls, data: dict) -> dict:
            data["name"] = data.pop("title")
            return data

    class LegacyInput(ExecutionInputType):
        item: Legacy

    run = start(LegacyInput, {"item": {"title": "Handbook"}})

    assert run.input == {"item": {"title": "Handbook"}}
    assert _received_by_the_worker(run, LegacyInput).item.name == "Handbook"


@pytest.mark.parametrize("field", [(SecretStr, ...), (Secret[str], ...), (str, Field(exclude=True))])
def test_an_input_with_a_secret_is_refused(post_start, field):
    login = create_model("Login", password=field)
    input_type = create_model("LoginsInput", __base__=ExecutionInputType, logins=(list[login], ...))

    response = post_start(input_type, {"logins": [{"password": "hunter2"}]})

    assert response.status_code == 400
    assert "hunter2" not in str(response.data)
    assert not AgenticExecution.objects.exists()


def test_a_secret_field_that_was_left_out_does_not_stop_the_run(start):
    class LoginInput(ExecutionInputType):
        password: SecretStr | None = None
        token: SecretStr = SecretStr("default")
        cache: str = Field("", exclude=True)

    assert start(LoginInput, {}).input == {}
