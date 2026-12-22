import pytest
from django.urls import reverse
from model_bakery import baker

from account.models import User
from agent.models import Agent, AgenticExecution, Conversation

pytestmark = pytest.mark.django_db


@pytest.mark.parametrize(("started_by_a_service_account", "origin"), [(True, "api"), (False, "panel")])
def test_each_run_says_where_it_came_from(admin_api_client, data_set, started_by_a_service_account, origin):
    starter = baker.make(User, is_service_account=started_by_a_service_account)
    agent = baker.make(Agent, dataset=data_set)
    conversation = baker.make(Conversation, user=starter, agent=agent, data_set=data_set)
    run = baker.make(AgenticExecution, agent=agent, conversation=conversation, input={})

    listed = admin_api_client.get(reverse("agentic-execution-list")).data["results"][0]
    detail = admin_api_client.get(reverse("agentic-execution-detail", kwargs={"pk": run.pk})).data

    assert (listed["origin"], detail["origin"]) == (origin, origin)
