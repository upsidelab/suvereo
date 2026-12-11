from datetime import timedelta

import pytest
from celery.exceptions import SoftTimeLimitExceeded
from django.db import IntegrityError, transaction
from django.utils import timezone
from model_bakery import baker
from suvereo_common.sandbox import SandboxDisabled, SandboxUnavailable, conversation_scope, execution_scope

from agent.models import AgenticExecution, Conversation, SandboxSession
from agent.sandbox.services import SandboxService
from agent.sandbox.tests.sandbox_mocks import MockSandbox, MockSandboxTool
from agent.services import ConversationDeletionService
from catalog.models import DataSet
from catalog.services import DataSetDeletionService
from pecl import settings

pytestmark = pytest.mark.django_db

SCOPE = "conversation:1"


class TestTools:
    def test_the_data_sets_provider_gives_its_sandbox_class_without_starting_a_sandbox(
        self, provider, sandbox_data_set
    ):
        assert SandboxService().sandbox_class(sandbox_data_set.id) is MockSandbox
        assert provider.created == []

    def test_a_provider_without_a_sandbox_class_is_unavailable(self):
        data_set = baker.make(DataSet, sandbox_provider="Sandboxless")

        with pytest.raises(SandboxUnavailable, match="doesn't set SANDBOX"):
            SandboxService().sandbox_class(data_set.id)

    def test_the_data_sets_provider_gives_its_tools_without_starting_a_sandbox(self, provider, sandbox_data_set):
        assert SandboxService().tools(sandbox_data_set.id) == [MockSandboxTool]
        assert provider.created == []

    def test_a_data_set_without_a_provider_has_no_sandbox_tools(self, data_set):
        with pytest.raises(SandboxDisabled):
            SandboxService().tools(data_set.id)

    def test_a_provider_that_is_not_installed_is_unavailable(self):
        data_set = baker.make(DataSet, sandbox_provider="Removed")

        with pytest.raises(SandboxUnavailable, match="isn't installed"):
            SandboxService().tools(data_set.id)


class TestGet:
    def test_a_data_set_without_a_provider_has_sandboxing_disabled(self, data_set):
        with pytest.raises(SandboxDisabled):
            SandboxService().get(data_set.id, SCOPE)

    def test_the_first_call_starts_a_sandbox(self, provider, sandbox_data_set):
        sandbox = SandboxService().get(sandbox_data_set.id, SCOPE)

        session = SandboxSession.objects.get(data_set=sandbox_data_set, scope=SCOPE)
        assert sandbox.ref == session.sandbox_ref
        assert session.provider == "Mock"
        assert session.image == "suvereo/sandbox-python"
        assert session.last_used_at is not None
        _, labels = provider.created[0]
        assert labels == {"suvereo.sandbox": "1", "suvereo.data_set": str(sandbox_data_set.id), "suvereo.scope": SCOPE}

    def test_the_same_scope_reuses_the_running_sandbox(self, provider, sandbox_data_set):
        first = SandboxService().get(sandbox_data_set.id, SCOPE)
        second = SandboxService().get(sandbox_data_set.id, SCOPE)

        assert first.ref == second.ref
        assert len(provider.created) == 1

    def test_another_scope_gets_its_own_sandbox(self, provider, sandbox_data_set):
        first = SandboxService().get(sandbox_data_set.id, SCOPE)
        second = SandboxService().get(sandbox_data_set.id, "conversation:2")

        assert first.ref != second.ref

    def test_a_dead_sandbox_is_replaced(self, provider, sandbox_data_set):
        first = SandboxService().get(sandbox_data_set.id, SCOPE)
        provider.alive.discard(first.ref)

        second = SandboxService().get(sandbox_data_set.id, SCOPE)

        assert second.ref != first.ref
        assert provider.destroyed == [first.ref]

    def test_a_provider_error_means_the_sandbox_is_unavailable(self, provider, sandbox_data_set):
        provider.fail_with = ConnectionError("host down")

        with pytest.raises(SandboxUnavailable):
            SandboxService().get(sandbox_data_set.id, SCOPE)

        assert not SandboxSession.objects.exists()

    def test_a_sandbox_that_cannot_be_attached_is_destroyed(self, provider, sandbox_data_set):
        provider.fail_attach_with = ConnectionError("host down")

        with pytest.raises(SandboxUnavailable):
            SandboxService().get(sandbox_data_set.id, SCOPE)

        assert provider.alive == set()
        assert len(provider.destroyed) == 1

    def test_a_sandbox_whose_row_does_not_commit_is_destroyed(self, provider, sandbox_data_set, monkeypatch):
        save = SandboxSession.save

        def save_failing_once_a_sandbox_is_set(session, *args, **kwargs):
            if session.sandbox_ref:
                raise IntegrityError()
            save(session, *args, **kwargs)

        monkeypatch.setattr(SandboxSession, "save", save_failing_once_a_sandbox_is_set)

        with pytest.raises(SandboxUnavailable):
            SandboxService().get(sandbox_data_set.id, SCOPE)

        assert len(provider.created) == 1
        assert provider.alive == set()

    def test_a_dead_sandbox_that_cannot_be_destroyed_keeps_its_ref(self, provider, sandbox_data_set):
        first = SandboxService().get(sandbox_data_set.id, SCOPE)
        provider.alive.discard(first.ref)
        provider.fail_destroy_of = {first.ref}

        with pytest.raises(SandboxUnavailable):
            SandboxService().get(sandbox_data_set.id, SCOPE)

        assert SandboxSession.objects.get(scope=SCOPE).sandbox_ref == first.ref
        assert len(provider.created) == 1

    def test_get_inside_an_outer_transaction_is_refused(self, provider, sandbox_data_set):
        with transaction.atomic(), pytest.raises(SandboxUnavailable):
            SandboxService().get(sandbox_data_set.id, SCOPE)

        assert provider.created == []

    def test_a_celery_time_limit_passes_through_and_the_new_sandbox_is_destroyed(self, provider, sandbox_data_set):
        provider.fail_attach_with = SoftTimeLimitExceeded()

        with pytest.raises(SoftTimeLimitExceeded):
            SandboxService().get(sandbox_data_set.id, SCOPE)

        assert provider.alive == set()

    def test_a_temporary_data_set_gets_a_sandbox(self, provider):
        data_set = baker.make(DataSet, sandbox_provider="Mock", is_temporary=True)

        SandboxService().get(data_set.id, SCOPE)

        assert len(provider.created) == 1

    def test_a_missing_data_set_has_sandboxing_disabled(self):
        with pytest.raises(SandboxDisabled):
            SandboxService().get(0, SCOPE)

    def test_a_provider_that_is_not_installed_is_unavailable(self):
        data_set = baker.make(DataSet, sandbox_provider="Removed")

        with pytest.raises(SandboxUnavailable):
            SandboxService().get(data_set.id, SCOPE)

    def test_a_provider_that_cannot_start_is_unavailable(self):
        data_set = baker.make(DataSet, sandbox_provider="Unconfigured")

        with pytest.raises(SandboxUnavailable, match="could not start"):
            SandboxService().get(data_set.id, SCOPE)

    def test_a_sandbox_past_its_lifetime_is_replaced(self, provider, sandbox_data_set):
        first = SandboxService().get(sandbox_data_set.id, SCOPE)
        SandboxSession.objects.update(started_at=timezone.now() - settings.SANDBOX_MAX_LIFETIME * 2)

        second = SandboxService().get(sandbox_data_set.id, SCOPE)

        assert second.ref != first.ref
        assert provider.destroyed == [first.ref]


class TestRelease:
    def test_release_destroys_the_sandbox_and_keeps_the_session(self, provider, sandbox_data_set):
        sandbox = SandboxService().get(sandbox_data_set.id, SCOPE)

        SandboxService().release(sandbox_data_set.id, SCOPE)

        assert provider.destroyed == [sandbox.ref]
        assert SandboxSession.objects.get(scope=SCOPE).sandbox_ref == ""

    def test_release_of_an_unknown_scope_does_nothing(self, provider, sandbox_data_set):
        SandboxService().release(sandbox_data_set.id, SCOPE)

        assert provider.destroyed == []

    def test_release_sessions_keeps_going_when_a_destroy_fails(self, provider, sandbox_data_set):
        failing = SandboxService().get(sandbox_data_set.id, "job:1")
        other = SandboxService().get(sandbox_data_set.id, "job:2")
        provider.fail_destroy_of = {failing.ref}

        SandboxService().release_sessions(SandboxSession.objects.order_by("scope"))

        assert provider.destroyed == [other.ref]
        assert SandboxSession.objects.get(scope="job:1").sandbox_ref == failing.ref


class TestReleaseExpired:
    def _session(self, data_set: DataSet, scope: str, idle: timedelta, age: timedelta) -> SandboxSession:
        SandboxService().get(data_set.id, scope)
        now = timezone.now()
        SandboxSession.objects.filter(scope=scope).update(last_used_at=now - idle, started_at=now - age)
        return SandboxSession.objects.get(scope=scope)

    def test_destroys_idle_and_too_old_sandboxes_only(self, provider, sandbox_data_set):
        idle = self._session(sandbox_data_set, "job:idle", settings.SANDBOX_IDLE_TIMEOUT * 2, timedelta(hours=1))
        old = self._session(sandbox_data_set, "job:old", timedelta(0), settings.SANDBOX_MAX_LIFETIME * 2)
        fresh = self._session(sandbox_data_set, "job:fresh", timedelta(0), timedelta(minutes=1))

        SandboxService().release_expired()

        assert sorted(provider.destroyed) == sorted([idle.sandbox_ref, old.sandbox_ref])
        assert SandboxSession.objects.get(pk=fresh.pk).sandbox_ref == fresh.sandbox_ref

    def test_a_sandbox_just_past_its_lifetime_is_left_for_get_to_replace(self, provider, sandbox_data_set):
        session = self._session(
            sandbox_data_set, "job:busy", timedelta(0), settings.SANDBOX_MAX_LIFETIME + timedelta(minutes=1)
        )

        SandboxService().release_expired()

        assert provider.destroyed == []
        assert SandboxSession.objects.get(pk=session.pk).sandbox_ref == session.sandbox_ref

    def test_forgets_sandboxes_of_a_provider_that_is_no_longer_installed(self, provider, sandbox_data_set):
        session = self._session(sandbox_data_set, "job:idle", settings.SANDBOX_IDLE_TIMEOUT * 2, timedelta(hours=1))
        SandboxSession.objects.filter(pk=session.pk).update(provider="Removed")

        SandboxService().release_expired()

        assert SandboxSession.objects.get(pk=session.pk).sandbox_ref == ""


class TestDeletion:
    def test_deleting_a_conversation_destroys_its_sandboxes(self, provider, sandbox_data_set, user):
        conversation = baker.make(Conversation, data_set=sandbox_data_set, user=user)
        execution = baker.make(AgenticExecution, conversation=conversation, input={})
        own = SandboxService().get(sandbox_data_set.id, conversation_scope(conversation.id))
        executions = SandboxService().get(sandbox_data_set.id, execution_scope(execution.id))
        other = SandboxService().get(sandbox_data_set.id, conversation_scope(conversation.id + 1))

        ConversationDeletionService.delete(Conversation.all_objects.filter(pk=conversation.pk))

        assert sorted(provider.destroyed) == sorted([own.ref, executions.ref])
        assert list(SandboxSession.objects.values_list("sandbox_ref", flat=True)) == [other.ref]

    def test_a_conversation_sandbox_that_cannot_be_destroyed_keeps_its_row(self, provider, sandbox_data_set, user):
        conversation = baker.make(Conversation, data_set=sandbox_data_set, user=user)
        sandbox = SandboxService().get(sandbox_data_set.id, conversation_scope(conversation.id))
        provider.fail_destroy_of = {sandbox.ref}

        ConversationDeletionService.delete(Conversation.all_objects.filter(pk=conversation.pk))

        assert not Conversation.all_objects.filter(pk=conversation.pk).exists()
        assert SandboxSession.objects.get().sandbox_ref == sandbox.ref

    def test_a_data_set_whose_sandbox_cannot_be_destroyed_is_not_deleted(self, provider, sandbox_data_set):
        sandbox = SandboxService().get(sandbox_data_set.id, "job:1")
        provider.fail_destroy_of = {sandbox.ref}

        with pytest.raises(SandboxUnavailable):
            DataSetDeletionService.delete(sandbox_data_set)

        assert DataSet.all_objects.filter(pk=sandbox_data_set.pk).exists()
        assert SandboxSession.objects.get().sandbox_ref == sandbox.ref

    def test_deleting_a_data_set_destroys_its_sandboxes(self, provider, sandbox_data_set):
        sandbox = SandboxService().get(sandbox_data_set.id, "job:1")

        DataSetDeletionService.delete(sandbox_data_set)

        assert provider.destroyed == [sandbox.ref]
        assert not SandboxSession.objects.exists()
