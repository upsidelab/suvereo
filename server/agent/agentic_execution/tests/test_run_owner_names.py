import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext
from django.urls import reverse
from model_bakery import baker

from account.models import User
from agent.models import Agent, AgenticExecution, Conversation

pytestmark = pytest.mark.django_db


def test_the_run_list_names_who_started_each_run(admin_api_client, data_set):
    owner = baker.make(User, first_name="Ada", last_name="Lovelace")
    agent = baker.make(Agent, dataset=data_set)
    conversation = baker.make(Conversation, user=owner, agent=agent, data_set=data_set)
    baker.make(AgenticExecution, agent=agent, conversation=conversation, input={})

    run = admin_api_client.get(reverse("agentic-execution-list")).data["results"][0]

    assert (run["user_first_name"], run["user_last_name"]) == ("Ada", "Lovelace")


def test_more_runs_cost_no_more_queries(admin_api_client, data_set):
    def list_with_one_more_run() -> int:
        agent = baker.make(Agent, dataset=data_set)
        conversation = baker.make(Conversation, user=baker.make(User), agent=agent, data_set=data_set)
        baker.make(AgenticExecution, agent=agent, conversation=conversation, input={})
        with CaptureQueriesContext(connection) as queries:
            admin_api_client.get(reverse("agentic-execution-list"))
        return len(queries)

    assert list_with_one_more_run() == list_with_one_more_run()
