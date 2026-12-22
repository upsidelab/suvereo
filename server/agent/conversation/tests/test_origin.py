import pytest
from django.urls import reverse
from model_bakery import baker
from rest_framework import status

from account.models import User
from agent.models import Agent, Conversation

pytestmark = pytest.mark.django_db


@pytest.fixture
def agent(data_set):
    return baker.make(Agent, dataset=data_set)


@pytest.fixture
def panel_chat(agent):
    person = baker.make(User, is_service_account=False)
    return baker.make(Conversation, user=person, agent=agent, data_set=agent.dataset)


@pytest.fixture
def api_chat(agent):
    bot = baker.make(User, is_service_account=True)
    return baker.make(Conversation, user=bot, agent=agent, data_set=agent.dataset)


def _origins(client, query=""):
    response = client.get(reverse("conversation-list") + query)
    assert response.status_code == status.HTTP_200_OK
    return {row["id"]: row["origin"] for row in response.data["results"]}


def test_the_list_says_where_each_chat_came_from(admin_api_client, panel_chat, api_chat):
    assert _origins(admin_api_client) == {panel_chat.id: "panel", api_chat.id: "api"}


def test_a_chat_says_where_it_came_from(admin_api_client, api_chat):
    response = admin_api_client.get(reverse("conversation-details", kwargs={"conversation_id": api_chat.id}))

    assert response.data["origin"] == "api"


@pytest.mark.parametrize("origin", ["panel", "api"])
def test_the_list_filters_by_origin(admin_api_client, panel_chat, api_chat, origin):
    assert set(_origins(admin_api_client, f"?origin={origin}").values()) == {origin}


def test_an_unknown_origin_is_refused(admin_api_client, panel_chat):
    response = admin_api_client.get(reverse("conversation-list") + "?origin=email")

    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert "origin" in response.data


def test_an_unknown_origin_is_never_read_as_panel():
    with pytest.raises(ValueError):
        Conversation.objects.with_origin("API")
