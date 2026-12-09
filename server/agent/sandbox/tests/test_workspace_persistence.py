from datetime import timedelta

import pytest
from django.core.files.storage import default_storage
from django.utils import timezone
from model_bakery import baker
from suvereo_common.sandbox import SandboxUnavailable, ScopedSandbox, conversation_scope

from agent.models import Conversation, SandboxSession
from agent.sandbox.services import SandboxService
from agent.sandbox.workspace_snapshots import ARCHIVE_PATH, RESTORE_COMMAND, SAVE_COMMAND
from agent.services import ConversationDeletionService
from catalog.models import DataSet
from pecl import settings

pytestmark = [pytest.mark.django_db(transaction=True), pytest.mark.usefixtures("temp_media_root")]

SCOPE = "conversation:1"


@pytest.fixture
def persisting_data_set():
    return baker.make(DataSet, sandbox_provider="Mock", sandbox_persist_workspace=True)


def _session() -> SandboxSession:
    return SandboxSession.objects.get(scope=SCOPE)


def _scoped(data_set: DataSet) -> ScopedSandbox:
    return ScopedSandbox(SandboxService(), data_set.id, SCOPE)


def _start_and_release(provider, data_set: DataSet, archive: bytes) -> str:
    SandboxService().get(data_set.id, SCOPE)
    sandbox_ref = _session().sandbox_ref
    provider.files[sandbox_ref][ARCHIVE_PATH] = archive
    SandboxService().release(data_set.id, SCOPE)
    return sandbox_ref


class TestSave:
    def test_release_saves_the_workspace(self, provider, persisting_data_set):
        sandbox_ref = _start_and_release(provider, persisting_data_set, b"archive")

        assert provider.commands[sandbox_ref] == [SAVE_COMMAND]
        assert provider.destroyed == [sandbox_ref]
        assert _session().snapshot.read() == b"archive"

    def test_the_sweeper_saves_the_workspace(self, provider, persisting_data_set):
        SandboxService().get(persisting_data_set.id, SCOPE)
        provider.files[_session().sandbox_ref][ARCHIVE_PATH] = b"archive"
        SandboxSession.objects.update(
            last_used_at=timezone.now() - settings.SANDBOX_IDLE_TIMEOUT - timedelta(minutes=1)
        )

        SandboxService().release_expired()

        assert _session().snapshot.read() == b"archive"

    def test_a_data_set_that_does_not_keep_workspaces_saves_nothing(self, provider, sandbox_data_set):
        sandbox_ref = _start_and_release(provider, sandbox_data_set, b"archive")

        assert provider.commands[sandbox_ref] == []
        assert not _session().snapshot

    def test_a_failed_save_drops_the_previous_one(self, provider, persisting_data_set):
        _start_and_release(provider, persisting_data_set, b"previous")
        previous = _session().snapshot
        SandboxService().get(persisting_data_set.id, SCOPE)
        provider.exec_exit_code = 1

        SandboxService().release(persisting_data_set.id, SCOPE)

        assert not _session().snapshot
        assert not previous.storage.exists(previous.name)
        assert _session().sandbox_ref == ""

    def test_a_save_is_kept_when_the_sandbox_cannot_be_destroyed(self, provider, persisting_data_set):
        SandboxService().get(persisting_data_set.id, SCOPE)
        sandbox_ref = _session().sandbox_ref
        provider.files[sandbox_ref][ARCHIVE_PATH] = b"archive"
        provider.fail_destroy_of = {sandbox_ref}
        SandboxSession.objects.update(last_used_at=timezone.now() - settings.SANDBOX_IDLE_TIMEOUT * 2)

        SandboxService().release_expired()

        assert _session().snapshot.read() == b"archive"
        assert _session().sandbox_ref == sandbox_ref

    def test_a_failed_restart_writes_no_saved_workspace(self, provider, persisting_data_set):
        SandboxService().get(persisting_data_set.id, SCOPE)
        provider.files[_session().sandbox_ref][ARCHIVE_PATH] = b"archive"
        SandboxSession.objects.update(started_at=timezone.now() - settings.SANDBOX_MAX_LIFETIME * 2)
        provider.fail_with = ConnectionError("host down")

        with pytest.raises(SandboxUnavailable):
            SandboxService().get(persisting_data_set.id, SCOPE)

        assert not _session().snapshot
        assert not default_storage.exists("sandbox_snapshots")

    def test_turning_persistence_off_deletes_the_saved_workspace(self, provider, persisting_data_set):
        _start_and_release(provider, persisting_data_set, b"archive")
        snapshot = _session().snapshot
        DataSet.objects.filter(pk=persisting_data_set.pk).update(sandbox_persist_workspace=False)

        _start_and_release(provider, persisting_data_set, b"archive")

        assert not _session().snapshot
        assert not snapshot.storage.exists(snapshot.name)


class TestRestore:
    def test_the_next_sandbox_gets_the_saved_workspace(self, provider, persisting_data_set):
        _start_and_release(provider, persisting_data_set, b"archive")

        SandboxService().get(persisting_data_set.id, SCOPE)

        sandbox_ref = _session().sandbox_ref
        assert provider.files[sandbox_ref][ARCHIVE_PATH] == b"archive"
        assert provider.commands[sandbox_ref] == [RESTORE_COMMAND]

    def test_the_first_call_after_a_restore_reports_the_reset_once(self, provider, persisting_data_set):
        _start_and_release(provider, persisting_data_set, b"archive")

        first = _scoped(persisting_data_set).python("x = 1")
        second = _scoped(persisting_data_set).python("x = 1")

        assert (first.state_reset, first.workspace_cleared) == (True, False)
        assert (second.state_reset, second.workspace_cleared) == (False, False)

    def test_without_a_saved_workspace_the_first_call_reports_it_cleared(self, provider, sandbox_data_set):
        _start_and_release(provider, sandbox_data_set, b"archive")
        sandbox = _scoped(sandbox_data_set)

        assert sandbox.exec("ls").state_reset is False
        result = sandbox.shell("ls")

        assert (result.state_reset, result.workspace_cleared) == (True, True)
        assert _session().unreported_reset == ""

    def test_a_failed_restore_reports_the_workspace_cleared(self, provider, persisting_data_set):
        _start_and_release(provider, persisting_data_set, b"archive")
        provider.exec_exit_code = 1

        result = _scoped(persisting_data_set).python("x = 1")

        assert result.workspace_cleared is True

    def test_a_missing_saved_workspace_reports_the_workspace_cleared(self, provider, persisting_data_set):
        _start_and_release(provider, persisting_data_set, b"archive")
        snapshot = _session().snapshot
        snapshot.storage.delete(snapshot.name)

        result = _scoped(persisting_data_set).python("x = 1")

        assert result.workspace_cleared is True

    def test_the_first_sandbox_of_a_scope_reports_no_reset(self, provider, persisting_data_set):
        result = _scoped(persisting_data_set).python("x = 1")

        assert (result.state_reset, result.workspace_cleared) == (False, False)


def test_deleting_a_conversation_deletes_its_saved_workspace(provider, persisting_data_set, user):
    conversation = baker.make(Conversation, data_set=persisting_data_set, user=user)
    scope = conversation_scope(conversation.id)
    SandboxService().get(persisting_data_set.id, scope)
    SandboxService().release(persisting_data_set.id, scope)
    snapshot = SandboxSession.objects.get(scope=scope).snapshot
    assert snapshot.storage.exists(snapshot.name)

    ConversationDeletionService.delete(Conversation.all_objects.filter(pk=conversation.pk))

    assert not SandboxSession.objects.exists()
    assert not snapshot.storage.exists(snapshot.name)
