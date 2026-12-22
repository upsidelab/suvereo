import pytest
from django.urls import reverse
from langchain_core.messages import AIMessage, HumanMessage, ToolMessage
from model_bakery import baker

from account.tests.helpers import client_for
from agent.core.memory import PersistentChatHistory
from agent.core.repositories import DjangoConversationRepository
from agent.models import Agent, AgenticExecution, Conversation

pytestmark = pytest.mark.django_db

SILENT_TOOL_CALL = [
    AIMessage(content="", tool_calls=[{"id": "1", "name": "find_visit", "args": {}}]),
    ToolMessage(content="done", tool_call_id="1", name="find_visit"),
]


@pytest.fixture
def run(user, data_set):
    agent = baker.make(Agent, dataset=data_set)
    conversation = baker.make(Conversation, user=user, agent=agent, data_set=data_set)
    return baker.make(
        AgenticExecution,
        agent=agent,
        conversation=conversation,
        input={},
        status=AgenticExecution.Status.FAILED,
        failure_code="validation_failed",
    )


@pytest.mark.parametrize(
    ("messages", "expected"),
    [
        ([], False),
        (SILENT_TOOL_CALL, False),
        ([HumanMessage(content="Summarise the visit."), AIMessage(content="I cannot.")], True),
    ],
)
def test_a_run_says_whether_its_conversation_has_anything_to_read(user, run, messages, expected):
    PersistentChatHistory(DjangoConversationRepository(Conversation), run.conversation_id).add_messages(messages)
    client = client_for(user)

    detail = client.get(reverse("agentic-execution-detail", kwargs={"pk": run.pk})).data
    conversation = client.get(reverse("conversation-details", kwargs={"conversation_id": run.conversation_id})).data

    assert detail["has_conversation_messages"] is expected
    assert bool(conversation["history"]) is expected


def test_the_list_does_not_look_for_messages(user, run):
    row = client_for(user).get(reverse("agentic-execution-list")).data["results"][0]

    assert "has_conversation_messages" not in row
