import pytest
from django.urls import reverse
from django.utils import timezone
from model_bakery import baker
from rest_framework import status

from account.authorization import PERMISSIONS
from account.models import User
from account.tests.helpers import assign_role, client_for, make_role
from agent.models import Agent, AgenticExecution, Conversation

pytestmark = pytest.mark.django_db

Status = AgenticExecution.Status


@pytest.fixture
def agent(data_set):
    return baker.make(Agent, dataset=data_set)


@pytest.fixture
def viewer(user, data_set):
    assign_role(user, data_set, make_role("Runs", PERMISSIONS.AGENTIC_EXECUTION.VIEW_ALL))
    return user


def _run(agent: Agent, started_by: User, run_status: str = Status.PENDING) -> AgenticExecution:
    conversation = baker.make(Conversation, user=started_by, agent=agent, data_set=agent.dataset)
    return baker.make(AgenticExecution, agent=agent, conversation=conversation, status=run_status, input={})


def _ids(user: User, query: str = "") -> list[int]:
    response = client_for(user).get(reverse("agentic-execution-list") + query)
    assert response.status_code == status.HTTP_200_OK, response.data
    return sorted(row["id"] for row in response.data["results"])


def _status_code(user: User, query: str) -> int:
    return client_for(user).get(reverse("agentic-execution-list") + query).status_code


class TestMine:
    def test_mine_keeps_only_the_runs_the_caller_started(self, viewer, agent):
        own = _run(agent, viewer)
        _run(agent, baker.make(User))

        assert _ids(viewer, "?mine=true") == [own.id]

    @pytest.mark.parametrize("value", ["1", "yes", "TRUE"])
    def test_a_mine_value_it_cannot_read_is_refused(self, viewer, value):
        assert _status_code(viewer, f"?mine={value}") == status.HTTP_400_BAD_REQUEST

    def test_without_mine_the_caller_sees_everything_they_may(self, viewer, agent):
        runs = [_run(agent, viewer), _run(agent, baker.make(User))]

        assert _ids(viewer) == sorted(run.id for run in runs)
        assert _ids(viewer, "?mine=false") == sorted(run.id for run in runs)


class TestStatus:
    def test_several_statuses_at_once(self, viewer, agent):
        pending = _run(agent, viewer, Status.PENDING)
        in_progress = _run(agent, viewer, Status.IN_PROGRESS)
        _run(agent, viewer, Status.FINISHED)

        assert _ids(viewer, "?status=pending,in_progress") == sorted([pending.id, in_progress.id])

    def test_one_status_still_works(self, viewer, agent):
        failed = _run(agent, viewer, Status.FAILED)
        _run(agent, viewer, Status.FINISHED)

        assert _ids(viewer, "?status=failed") == [failed.id]

    def test_a_blank_status_counts_as_not_given(self, viewer, agent):
        run = _run(agent, viewer, Status.FINISHED)

        assert _ids(viewer, "?status=") == [run.id]

    def test_an_empty_status_entry_is_refused(self, viewer):
        assert _status_code(viewer, "?status=,") == status.HTTP_400_BAD_REQUEST

    def test_an_unknown_status_is_refused(self, viewer, agent):
        response = client_for(viewer).get(reverse("agentic-execution-list") + "?status=pending,done")

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "status" in response.data


class TestIds:
    def test_a_malformed_id_is_refused_not_a_server_error(self, viewer):
        assert _status_code(viewer, "?dataset_id=abc") == status.HTTP_400_BAD_REQUEST
        assert _status_code(viewer, "?agent_id=abc") == status.HTTP_400_BAD_REQUEST
        assert _status_code(viewer, "?agent_id=1.9") == status.HTTP_400_BAD_REQUEST

    def test_filters_combine(self, viewer, agent, data_set):
        match = _run(agent, viewer, Status.FAILED)
        _run(baker.make(Agent, dataset=data_set), viewer, Status.FAILED)
        _run(agent, baker.make(User), Status.FAILED)

        assert _ids(viewer, f"?agent_id={agent.id}&status=failed&mine=true&dataset_id={data_set.id}") == [match.id]


class TestOrder:
    def test_runs_started_at_the_same_moment_keep_a_stable_order(self, viewer, agent):
        runs = [_run(agent, viewer) for _ in range(3)]
        AgenticExecution.objects.update(started_at=timezone.now())

        response = client_for(viewer).get(reverse("agentic-execution-list"))

        assert [row["id"] for row in response.data["results"]] == [run.id for run in reversed(runs)]
