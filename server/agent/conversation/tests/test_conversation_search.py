import pytest
from django.urls import reverse
from model_bakery import baker

from account.models import User
from agent.models import Agent, Conversation

pytestmark = pytest.mark.django_db


@pytest.fixture
def chats(data_set):
    agent = baker.make(Agent, dataset=data_set)
    ada = baker.make(User, email="ada@example.com", first_name="Ada", last_name="Lovelace")
    grace = baker.make(User, email="grace@example.com", first_name="Grace", last_name="Hopper")
    return {
        "invoice": baker.make(Conversation, user=ada, agent=agent, data_set=data_set, summary="Invoice for March"),
        "refund": baker.make(Conversation, user=grace, agent=agent, data_set=data_set, summary="Refund request"),
    }


def _found(client, search, **params):
    response = client.get(reverse("conversation-list"), {"search": search, **params})
    assert response.status_code == 200
    return {row["summary"] for row in response.data["results"]}


@pytest.mark.parametrize(
    ("search", "found"),
    [
        ("invoice", {"Invoice for March"}),
        ("grace@example", {"Refund request"}),
        ("lovelace", {"Invoice for March"}),
        ("Grace refund", {"Refund request"}),
        ("example.com", {"Invoice for March", "Refund request"}),
        ("nothing like this", set()),
    ],
)
def test_search_matches_the_title_and_the_owner(admin_api_client, chats, search, found):
    assert _found(admin_api_client, search) == found


def test_search_never_widens_what_the_caller_can_see(api_client, user, data_set, chats):
    agent = baker.make(Agent, dataset=data_set)
    baker.make(Conversation, user=user, agent=agent, data_set=data_set, summary="My invoice question")

    assert _found(api_client, "invoice") == {"My invoice question"}


def test_search_in_the_callers_own_chats_matches_only_the_title(api_client, user, data_set):
    agent = baker.make(Agent, dataset=data_set)
    baker.make(Conversation, user=user, agent=agent, data_set=data_set, summary="My invoice question")

    assert _found(api_client, user.email, mine="true") == set()
    assert _found(api_client, "invoice", mine="true") == {"My invoice question"}
