import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext
from django.urls import reverse
from langchain_core.messages import AIMessage, BaseMessage, HumanMessage, ToolMessage
from model_bakery import baker

from account.authorization import PERMISSIONS
from account.models import User
from account.tests.helpers import assign_role, client_for, make_role
from agent.core.memory import PersistentChatHistory
from agent.core.repositories import DjangoConversationRepository
from agent.models import Agent, AgenticExecution, Conversation

pytestmark = pytest.mark.django_db


@pytest.fixture
def run(user, data_set):
    agent = baker.make(Agent, dataset=data_set)
    conversation = baker.make(Conversation, user=user, agent=agent, data_set=data_set)
    return baker.make(AgenticExecution, agent=agent, conversation=conversation, input={})


def _call(call_id: str, tool_name: str, **args: object) -> dict:
    return {"id": call_id, "name": tool_name, "args": args}


def _result(call_id: str, tool_name: str, output: str = "done") -> ToolMessage:
    return ToolMessage(content=output, tool_call_id=call_id, name=tool_name)


def _record_turn(run: AgenticExecution, *messages: BaseMessage) -> None:
    PersistentChatHistory(DjangoConversationRepository(Conversation), run.conversation_id).add_messages(list(messages))


def _detail(user: User, run: AgenticExecution) -> dict:
    return client_for(user).get(reverse("agentic-execution-detail", kwargs={"pk": run.pk})).data


def _steps(user: User, run: AgenticExecution) -> list[tuple[str, str]]:
    return [(step["tool_name"], step["text"]) for step in _detail(user, run)["steps"]]


class TestRunSteps:
    def test_each_tool_call_is_one_step_with_the_text_written_before_it(self, user, run):
        _record_turn(
            run,
            HumanMessage(content="Summarise the visit."),
            AIMessage(content="Let me find the visit.", tool_calls=[_call("1", "find_visit")]),
            _result("1", "find_visit"),
            AIMessage(content="", tool_calls=[_call("2", "run_python")]),
            _result("2", "run_python"),
            AIMessage(content="Now the lab results.", tool_calls=[_call("3", "find_visit")]),
            _result("3", "find_visit"),
            AIMessage(content="{}"),
        )

        assert _steps(user, run) == [
            ("find_visit", "Let me find the visit."),
            ("run_python", ""),
            ("find_visit", "Now the lab results."),
        ]

    def test_parallel_tool_calls_are_separate_steps_and_the_first_carries_the_text(self, user, run):
        _record_turn(
            run,
            AIMessage(content="Checking both.", tool_calls=[_call("1", "find_visit"), _call("2", "find_labs")]),
            _result("2", "find_labs"),
            _result("1", "find_visit"),
            AIMessage(content="{}"),
        )

        assert _steps(user, run) == [("find_visit", "Checking both."), ("find_labs", "")]

    def test_a_retry_adds_its_steps_after_the_earlier_ones(self, user, run):
        for number in ("1", "2"):
            _record_turn(
                run,
                HumanMessage(content="Try again."),
                AIMessage(content=f"Attempt {number}.", tool_calls=[_call(number, "find_visit")]),
                _result(number, "find_visit"),
                AIMessage(content="{}"),
            )

        assert _steps(user, run) == [("find_visit", "Attempt 1."), ("find_visit", "Attempt 2.")]

    def test_a_refused_turn_keeps_its_steps(self, user, run):
        _record_turn(
            run,
            AIMessage(content="", tool_calls=[_call("1", "find_visit")]),
            _result("1", "find_visit"),
            AIMessage(content="", response_metadata={"stop_reason": "refusal"}),
        )

        assert _steps(user, run) == [("find_visit", "")]

    def test_steps_leave_out_the_arguments_and_the_output(self, user, run):
        _record_turn(
            run,
            AIMessage(content="Counting.", tool_calls=[_call("1", "run_python", code="ARGUMENT")]),
            _result("1", "run_python", output="OUTPUT"),
            AIMessage(content="ANSWER"),
        )

        steps = _detail(user, run)["steps"]

        assert [set(step) for step in steps] == [{"tool_name", "text", "created_at"}]
        assert not any(word in str(steps) for word in ("ARGUMENT", "OUTPUT", "ANSWER"))

    def test_a_run_without_tool_calls_has_no_steps(self, user, run):
        _record_turn(run, HumanMessage(content="Hello"), AIMessage(content="{}"))

        assert _steps(user, run) == []

    def test_whoever_can_open_the_run_reads_its_steps(self, data_set, run):
        _record_turn(run, AIMessage(content="", tool_calls=[_call("1", "find_visit")]), AIMessage(content="{}"))
        viewer = baker.make(User)
        assign_role(viewer, data_set, make_role("Runs", PERMISSIONS.AGENTIC_EXECUTION.VIEW_ALL))

        assert _steps(viewer, run) == [("find_visit", "")]

    def test_more_steps_cost_no_more_queries(self, admin_user, run):
        def count_queries() -> int:
            with CaptureQueriesContext(connection) as queries:
                _detail(admin_user, run)
            return len(queries)

        without_steps = count_queries()
        calls = [_call(str(number), "find_visit") for number in range(5)]
        _record_turn(run, AIMessage(content="", tool_calls=calls), AIMessage(content="{}"))

        assert len(_steps(admin_user, run)) == 5
        assert count_queries() == without_steps

    def test_the_list_leaves_steps_out(self, user, run):
        response = client_for(user).get(reverse("agentic-execution-list"))

        assert "steps" not in response.data["results"][0]
