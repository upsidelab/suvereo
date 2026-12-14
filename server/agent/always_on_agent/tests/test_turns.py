import pytest
from django.utils import timezone
from model_bakery import baker
from rest_framework.test import APIClient

from account.authorization import PERMISSIONS
from account.models import User
from account.tests.helpers import grant
from agent.models import AlwaysOnAgentEvent, AlwaysOnAgentTurn, Message


def make_turn(
    instance, text="hi", status=AlwaysOnAgentTurn.Status.FINISHED, replies=("an answer",), type="user.message"
):
    event = baker.make(AlwaysOnAgentEvent, instance=instance, type=type, input={"text": text})
    turn = baker.make(AlwaysOnAgentTurn, event=event, status=status, finished_at=timezone.now())
    for reply in replies:
        baker.make(Message, conversation=instance.conversation, turn=turn, type=Message.MessageType.AI, text=reply)
    return turn


def turns_url(instance):
    return f"/api/always-on-agent-instances/{instance.pk}/turns/"


@pytest.mark.django_db
class TestListTurns:
    def test_returns_the_last_ai_message_as_reply(self, api_client, instance):
        turn = make_turn(instance, replies=("first try", "final answer"))
        baker.make(
            Message, conversation=instance.conversation, turn=turn, type=Message.MessageType.FUNCTION, text="tool"
        )
        row = api_client.get(turns_url(instance)).data["results"][0]
        assert (row["id"], row["event"], row["status"], row["reply"]) == (
            turn.pk,
            turn.event_id,
            "finished",
            "final answer",
        )

    def test_failed_and_in_progress_turns_have_no_reply(self, api_client, instance):
        make_turn(instance, status=AlwaysOnAgentTurn.Status.FAILED)
        make_turn(instance, status=AlwaysOnAgentTurn.Status.IN_PROGRESS)
        assert [row["reply"] for row in api_client.get(turns_url(instance)).data["results"]] == [None, None]

    def test_failed_turn_carries_its_error(self, api_client, instance):
        turn = make_turn(instance, status=AlwaysOnAgentTurn.Status.FAILED)
        turn.mark_failed("boom")
        assert api_client.get(turns_url(instance)).data["results"][0]["error"] == "boom"

    def test_finished_turn_without_ai_message_has_no_reply(self, api_client, instance):
        make_turn(instance, replies=())
        assert api_client.get(turns_url(instance)).data["results"][0]["reply"] is None

    def test_oldest_first(self, api_client, instance):
        turns = [make_turn(instance) for _ in range(3)]
        assert [row["id"] for row in api_client.get(turns_url(instance)).data["results"]] == [t.pk for t in turns]

    def test_filters_by_event_ids(self, api_client, instance):
        wanted, _, other = make_turn(instance), make_turn(instance), make_turn(instance)
        ids = f"{wanted.event_id},{other.event_id}"
        response = api_client.get(f"{turns_url(instance)}?event_ids={ids}")
        assert [row["id"] for row in response.data["results"]] == [wanted.pk, other.pk]

    def test_malformed_event_ids_are_rejected(self, api_client, instance):
        assert api_client.get(f"{turns_url(instance)}?event_ids=1,x").status_code == 400

    def test_filters_by_event_type(self, api_client, instance):
        message = make_turn(instance)
        make_turn(instance, type="order.created")
        response = api_client.get(f"{turns_url(instance)}?event_type=user.message")
        assert [row["id"] for row in response.data["results"]] == [message.pk]

    def test_a_retried_event_lists_every_turn(self, api_client, instance):
        failed = make_turn(instance, status=AlwaysOnAgentTurn.Status.FAILED)
        retry = baker.make(AlwaysOnAgentTurn, event=failed.event, status=AlwaysOnAgentTurn.Status.FINISHED)
        response = api_client.get(f"{turns_url(instance)}?event_ids={failed.event_id}")
        assert [row["id"] for row in response.data["results"]] == [failed.pk, retry.pk]

    def test_turns_of_other_instances_are_not_listed(self, api_client, instance, agent, user):
        other = baker.make(type(instance), agent=agent, conversation=baker.make("agent.Conversation", user=user))
        make_turn(other)
        assert api_client.get(turns_url(instance)).data["results"] == []

    def test_view_all_holder_can_read(self, instance):
        make_turn(instance)
        watcher = APIClient()
        watcher.force_authenticate(user=grant(baker.make(User), PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.VIEW_ALL))
        assert len(watcher.get(turns_url(instance)).data["results"]) == 1

    def test_stranger_gets_404(self, instance):
        stranger = APIClient()
        stranger.force_authenticate(user=baker.make(User))
        assert stranger.get(turns_url(instance)).status_code == 404

    def test_unauthenticated(self, instance):
        assert APIClient().get(turns_url(instance)).status_code == 401
