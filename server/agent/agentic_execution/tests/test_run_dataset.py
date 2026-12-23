import pytest
from django.urls import reverse
from model_bakery import baker

from agent.models import Agent, AgenticExecution, Conversation

pytestmark = pytest.mark.django_db


def test_each_run_names_its_data_set(admin_api_client, data_set):
    agent = baker.make(Agent, dataset=data_set)
    conversation = baker.make(Conversation, agent=agent, data_set=data_set)
    run = baker.make(AgenticExecution, agent=agent, conversation=conversation, input={})

    listed = admin_api_client.get(reverse("agentic-execution-list")).data["results"][0]
    detail = admin_api_client.get(reverse("agentic-execution-detail", kwargs={"pk": run.pk})).data

    assert (listed["dataset_id"], detail["dataset_id"]) == (data_set.pk, data_set.pk)
