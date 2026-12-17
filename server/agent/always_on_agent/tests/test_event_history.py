from datetime import timedelta

import pytest
from django.utils import timezone
from model_bakery import baker

from agent.models import AlwaysOnAgentEvent

FINISHED = AlwaysOnAgentEvent.Status.FINISHED
FAILED = AlwaysOnAgentEvent.Status.FAILED
PENDING = AlwaysOnAgentEvent.Status.PENDING


@pytest.fixture
def make_event(instance):
    start = timezone.now() - timedelta(hours=1)
    clock = {"n": 0}

    def make(event_type, status=FINISHED):
        clock["n"] += 1
        finished_at = start + timedelta(seconds=clock["n"]) if status != PENDING else None
        return baker.make(
            AlwaysOnAgentEvent, instance=instance, type=event_type, status=status, finished_at=finished_at
        )

    return make


@pytest.fixture
def url(instance):
    return f"/api/always-on-agent-instances/{instance.pk}/events/"


@pytest.mark.django_db
class TestOrderingAndStatusList:
    def test_orders_by_finish_time_not_by_id(self, api_client, url, make_event):
        first = make_event("a")
        second = make_event("a")
        AlwaysOnAgentEvent.objects.filter(pk=first.pk).update(finished_at=second.finished_at + timedelta(seconds=1))
        ids = lambda query: [row["id"] for row in api_client.get(f"{url}?{query}").data["results"]]  # noqa: E731
        assert ids("ordering=-finished_at") == [first.pk, second.pk]
        assert ids("ordering=finished_at") == [second.pk, first.pk]
        assert ids("ordering=-id") == [second.pk, first.pk]

    def test_status_accepts_a_comma_separated_list(self, api_client, url, make_event):
        finished, failed = make_event("a"), make_event("a", FAILED)
        make_event("a", PENDING)
        response = api_client.get(f"{url}?status=finished,failed&ordering=id")
        assert [row["id"] for row in response.data["results"]] == [finished.pk, failed.pk]

    def test_rejects_unknown_status_and_ordering(self, api_client, url):
        assert api_client.get(f"{url}?status=done").status_code == 400
        assert api_client.get(f"{url}?ordering=priority").status_code == 400

    def test_explicit_ordering_overrides_the_queue_order(self, api_client, instance, url):
        low = baker.make(AlwaysOnAgentEvent, instance=instance, priority=0)
        high = baker.make(AlwaysOnAgentEvent, instance=instance, priority=2)
        queue = api_client.get(f"{url}?status=pending").data["results"]
        assert [row["id"] for row in queue] == [high.pk, low.pk]
        by_id = api_client.get(f"{url}?status=pending&ordering=id").data["results"]
        assert [row["id"] for row in by_id] == [low.pk, high.pk]


@pytest.mark.django_db
class TestEventCountBetweenPreviousOfType:
    def counts(self, api_client, url, query=""):
        response = api_client.get(
            f"{url}?type=user.message&status=finished,failed&event_count_between_previous_of_type=true{query}"
        )
        assert response.status_code == 200
        return [(row["id"], row["event_count_between_previous_of_type"]) for row in response.data["results"]]

    def test_counts_other_events_finished_between_messages(self, api_client, url, make_event):
        first = make_event("user.message")
        for _ in range(3):
            make_event("thought")
        second = make_event("user.message")
        third = make_event("user.message")
        make_event("thought", FAILED)
        make_event("thought")
        fourth = make_event("user.message")
        assert self.counts(api_client, url, "&ordering=-finished_at") == [
            (fourth.pk, 2),
            (third.pk, 0),
            (second.pk, 3),
            (first.pk, 0),
        ]

    def test_counts_do_not_depend_on_the_page_or_the_status_filter(self, api_client, url, make_event):
        make_event("thought")
        make_event("user.message")
        make_event("thought")
        failed = make_event("user.message", FAILED)
        response = api_client.get(
            f"{url}?type=user.message&status=failed&event_count_between_previous_of_type=true&ordering=-finished_at&page_size=1"
        )
        assert [(row["id"], row["event_count_between_previous_of_type"]) for row in response.data["results"]] == [
            (failed.pk, 1)
        ]

    def test_events_before_the_first_message_count_from_the_beginning(self, api_client, url, make_event):
        make_event("thought")
        make_event("thought")
        first = make_event("user.message")
        assert self.counts(api_client, url) == [(first.pk, 2)]

    def test_unsettled_events_are_not_counted(self, api_client, url, make_event):
        make_event("user.message")
        make_event("thought", PENDING)
        make_event("thought", AlwaysOnAgentEvent.Status.IN_PROGRESS)
        message = make_event("user.message")
        assert self.counts(api_client, url, "&ordering=-finished_at")[0] == (message.pk, 0)

    def test_several_types_are_searched_and_everything_else_is_counted(self, api_client, url, make_event):
        make_event("thought")
        first = make_event("user.message")
        make_event("thought")
        second = make_event("alert")
        make_event("alert.ack")
        make_event("thought")
        third = make_event("user.message")
        response = api_client.get(
            f"{url}?type=user.message,alert&status=finished,failed&event_count_between_previous_of_type=true"
            "&ordering=-finished_at"
        )
        counts = [(row["id"], row["event_count_between_previous_of_type"]) for row in response.data["results"]]
        assert counts == [(third.pk, 2), (second.pk, 1), (first.pk, 1)]

    def test_follows_id_ordering_and_counts_events_of_every_status(self, api_client, url, make_event):
        first = make_event("user.message")
        make_event("thought")
        make_event("thought", PENDING)
        second = make_event("user.message", PENDING)
        make_event("thought", FAILED)
        make_event("thought", AlwaysOnAgentEvent.Status.IN_PROGRESS)
        make_event("thought")
        third = make_event("user.message")
        response = api_client.get(f"{url}?type=user.message&event_count_between_previous_of_type=true")
        counts = [(row["id"], row["event_count_between_previous_of_type"]) for row in response.data["results"]]
        assert counts == [(third.pk, 3), (second.pk, 2), (first.pk, 0)]

    def test_id_order_counts_by_id_even_when_finish_order_differs(self, api_client, url, make_event):
        first = make_event("user.message")
        thought = make_event("thought")
        make_event("user.message")
        AlwaysOnAgentEvent.objects.filter(pk=thought.pk).update(finished_at=first.finished_at - timedelta(minutes=1))
        by_id = api_client.get(f"{url}?type=user.message&event_count_between_previous_of_type=true&ordering=id")
        assert [row["event_count_between_previous_of_type"] for row in by_id.data["results"]] == [0, 1]
        by_finish = api_client.get(
            f"{url}?type=user.message&status=finished&event_count_between_previous_of_type=true&ordering=finished_at"
        )
        assert [row["event_count_between_previous_of_type"] for row in by_finish.data["results"]] == [1, 0]

    def test_requires_a_type(self, api_client, url):
        assert api_client.get(f"{url}?event_count_between_previous_of_type=true").status_code == 400

    def test_finished_at_ordering_requires_settled_statuses(self, api_client, url):
        base = f"{url}?type=user.message&event_count_between_previous_of_type=true&ordering=-finished_at"
        assert api_client.get(base).status_code == 400
        assert api_client.get(f"{base}&status=pending").status_code == 400
        assert api_client.get(f"{base}&status=finished").status_code == 200

    def test_the_pending_queue_order_has_no_count(self, api_client, url):
        base = f"{url}?type=user.message&event_count_between_previous_of_type=true&status=pending"
        assert api_client.get(base).status_code == 400
        assert api_client.get(f"{base}&ordering=id").status_code == 200

    def test_events_without_the_option_carry_no_count(self, api_client, url, make_event):
        make_event("user.message")
        assert api_client.get(url).data["results"][0]["event_count_between_previous_of_type"] is None
