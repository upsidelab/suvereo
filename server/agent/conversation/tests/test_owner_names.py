import pytest
from django.urls import reverse
from model_bakery import baker

from account.models import User
from agent.models import Agent, Conversation

pytestmark = pytest.mark.django_db

OWNER_NAMES = {"user_first_name": "Ada", "user_last_name": "Lovelace"}


@pytest.fixture
def chat(data_set):
    owner = baker.make(User, first_name="Ada", last_name="Lovelace")
    return baker.make(Conversation, user=owner, agent=baker.make(Agent, dataset=data_set), data_set=data_set)


def _names(payload: dict) -> dict:
    return {key: payload[key] for key in OWNER_NAMES}


def test_the_chat_list_names_each_owner(admin_api_client, chat):
    results = admin_api_client.get(reverse("conversation-list")).data["results"]

    assert _names(results[0]) == OWNER_NAMES


def test_a_chat_names_its_owner(admin_api_client, chat):
    response = admin_api_client.get(reverse("conversation-details", kwargs={"conversation_id": chat.id}))

    assert _names(response.data) == OWNER_NAMES
