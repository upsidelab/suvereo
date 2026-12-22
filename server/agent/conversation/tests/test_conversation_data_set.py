import pytest
from django.urls import reverse
from model_bakery import baker

from account.tests.helpers import client_for
from agent.models import Agent, Conversation

pytestmark = pytest.mark.django_db


def test_a_conversation_names_its_data_set_and_the_list_does_not(user, data_set):
    agent = baker.make(Agent, dataset=data_set)
    conversation = baker.make(Conversation, user=user, agent=agent, data_set=data_set)
    client = client_for(user)

    detail = client.get(reverse("conversation-details", kwargs={"conversation_id": conversation.id})).data
    row = client.get(reverse("conversation-list")).data["results"][0]

    assert detail["data_set_id"] == data_set.id
    assert "data_set_id" not in row
