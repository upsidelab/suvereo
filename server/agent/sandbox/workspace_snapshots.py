import logging
import uuid
from collections.abc import Callable

from django.core.files.base import ContentFile
from django.db import transaction
from suvereo_common.sandbox import BaseSandbox, SandboxError

from agent.models import SandboxSession

logger = logging.getLogger(__name__)

ARCHIVE_PATH = "/tmp/suvereo-workspace.tar.gz"
SAVE_COMMAND = f"tar -czf {ARCHIVE_PATH} --warning=no-file-changed .; [ $? -le 1 ]"
RESTORE_COMMAND = f"tar -xzf {ARCHIVE_PATH} && rm -f {ARCHIVE_PATH}"


class WorkspaceSnapshots:
    def save(self, session: SandboxSession, attach: Callable[[], BaseSandbox]) -> None:
        content = self._archive(session, attach) if session.data_set.sandbox_persist_workspace else None
        self.drop(session)
        if content is not None:
            storage = session.snapshot.storage
            name = session.snapshot.field.generate_filename(session, f"{session.pk}-{uuid.uuid4().hex}.tar.gz")
            session.snapshot = name
            transaction.on_commit(lambda: storage.save(name, ContentFile(content)))

    def restore(self, session: SandboxSession, sandbox: BaseSandbox) -> bool:
        if not (session.snapshot and session.data_set.sandbox_persist_workspace):
            return False
        try:
            with session.snapshot.open("rb") as snapshot:
                sandbox.put_file(ARCHIVE_PATH, snapshot.read())
            self._run(sandbox, RESTORE_COMMAND)
        except Exception:
            logger.exception("Could not restore the workspace of %s", session.scope)
            return False
        return True

    @staticmethod
    def drop(session: SandboxSession) -> None:
        if session.snapshot:
            storage, name = session.snapshot.storage, session.snapshot.name
            session.snapshot = None
            transaction.on_commit(lambda: storage.delete(name))

    def _archive(self, session: SandboxSession, attach: Callable[[], BaseSandbox]) -> bytes | None:
        try:
            sandbox = attach()
            self._run(sandbox, SAVE_COMMAND)
            return sandbox.get_file(ARCHIVE_PATH)
        except Exception as e:
            logger.warning("Could not save the workspace of %s, so the next sandbox starts empty: %s", session.scope, e)
            return None

    @staticmethod
    def _run(sandbox: BaseSandbox, command: str) -> None:
        result = sandbox.exec(command)
        if result.exit_code != 0:
            raise SandboxError(result.stderr.strip() or f"exit code {result.exit_code}")
