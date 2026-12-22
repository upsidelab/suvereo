import pytest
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
