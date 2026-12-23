import pytest
from django.urls import reverse
from django.utils import timezone
from model_bakery import baker
from rest_framework import status
from rest_framework.response import Response
from rest_framework.test import APIClient

from account.authorization import PERMISSIONS
from account.models import User
from account.tests.helpers import assign_role, client_for, make_role
from agent.models import Agent, AgenticExecution, AlwaysOnAgentInstance, Conversation
from catalog.models import DataSet

pytestmark = pytest.mark.django_db

URL = reverse("conversation-agent-list")


def _chat_with(agent: Agent, user: User | None = None, **fields: object) -> Conversation:
    owner = user or baker.make(User)
    return baker.make(Conversation, user=owner, agent=agent, data_set=agent.dataset, summary="A chat", **fields)


def _names(response: Response) -> list[str]:
    assert response.status_code == status.HTTP_200_OK
    return [agent["name"] for agent in response.data]


def test_returns_401_when_unauthenticated():
    assert APIClient().get(URL).status_code == status.HTTP_401_UNAUTHORIZED


def test_lists_each_agent_with_a_chat_once_by_name_deleted_ones_included(admin_api_client, data_set):
    zebra = baker.make(Agent, dataset=data_set, name="Zebra")
    alder = baker.make(Agent, dataset=data_set, name="alder", deleted_at=timezone.now())
    baker.make(Agent, dataset=data_set, name="Never used")
    for agent in (zebra, zebra, alder):
        _chat_with(agent)

    response = admin_api_client.get(URL)

    assert _names(response) == ["alder", "Zebra"]
    assert response.data[0]["dataset"] == data_set.id
    assert response.data[0]["deleted_at"] is not None
    assert response.data[1]["deleted_at"] is None


def test_agents_only_in_runs_always_on_instances_or_temporary_chats_are_not_choices(admin_api_client, data_set):
    batch = baker.make(Agent, dataset=data_set, name="Batch")
    baker.make(AgenticExecution, agent=batch, conversation=_chat_with(batch), input={})
    watcher = baker.make(Agent, dataset=data_set, name="Watcher")
    baker.make(AlwaysOnAgentInstance, agent=watcher, conversation=_chat_with(watcher))
    _chat_with(baker.make(Agent, dataset=data_set, name="Evaluated"), is_temporary=True)

    assert _names(admin_api_client.get(URL)) == []


def test_a_reader_of_every_chat_in_a_data_set_gets_its_agents_and_no_others(user, data_set):
    assign_role(user, data_set, make_role("Chats", PERMISSIONS.CONVERSATION.VIEW_ALL))
    _chat_with(baker.make(Agent, dataset=data_set, name="Here"))
    _chat_with(baker.make(Agent, dataset=baker.make(DataSet), name="Elsewhere"))

    assert _names(client_for(user).get(URL)) == ["Here"]


def test_only_agents_of_chats_the_caller_can_see_are_listed(api_client, user, data_set):
    mine, theirs = baker.make(Agent, dataset=data_set, name="Mine"), baker.make(Agent, dataset=data_set, name="Theirs")
    _chat_with(mine, user=user)
    _chat_with(theirs)

    assert _names(api_client.get(URL)) == ["Mine"]


def test_filters_by_data_set(admin_api_client, data_set):
    _chat_with(baker.make(Agent, dataset=data_set, name="Here"))
    _chat_with(baker.make(Agent, dataset=baker.make(DataSet), name="Elsewhere"))

    assert _names(admin_api_client.get(URL, {"data_set_id": data_set.id})) == ["Here"]


def test_a_data_set_id_that_is_not_a_number_is_refused(admin_api_client):
    response = admin_api_client.get(URL, {"data_set_id": "riverside"})

    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert "data_set_id" in response.data


def test_a_blank_data_set_id_counts_as_not_given(admin_api_client, data_set):
    _chat_with(baker.make(Agent, dataset=data_set, name="Here"))

    assert _names(admin_api_client.get(URL, {"data_set_id": ""})) == ["Here"]
