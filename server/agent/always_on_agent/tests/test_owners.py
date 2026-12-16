import pytest
from model_bakery import baker

from account.models import User
from agent.always_on_agent.services import AlwaysOnAgentService
from agent.models import AlwaysOnAgentEvent

pytestmark = pytest.mark.django_db


class TestStartingAnInstance:
    def test_the_creator_becomes_its_first_owner(self, instance, user):
        assert instance.created_by_user == user
        assert [(owner.user, owner.added_by) for owner in instance.owners.all()] == [(user, user)]


class TestPushedBy:
    def test_the_pusher_is_recorded_on_the_event(self, instance):
        pusher = baker.make(User)

        event = AlwaysOnAgentService().post_event(instance, "order.created", {"order_id": 1}, pushed_by=pusher)

        assert AlwaysOnAgentEvent.objects.get(pk=event.pk).pushed_by == pusher

    def test_an_event_without_a_pusher_records_none(self, instance):
        event = AlwaysOnAgentService().post_event(instance, "order.created", {"order_id": 1})

        assert event.pushed_by is None
