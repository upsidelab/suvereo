import json
import posixpath
from typing import Any

from suvereo_common.repositories import BaseConversationRepository
from suvereo_common.sandbox import BaseSandbox, SandboxDisabled, SandboxError, SandboxUnavailable

SYNCED_FILES_NAME = "synced_input_files.json"


class InputSyncer:
    def __init__(self, sandbox: BaseSandbox, repository: BaseConversationRepository, conversation_id: Any):
        self._sandbox = sandbox
        self._repository = repository
        self._conversation_id = conversation_id
        self._synced_files_path = f"{sandbox.STATE_DIR}/{SYNCED_FILES_NAME}"

    def sync(self) -> tuple[list[str], list[str]]:
        try:
            uploaded = self._repository.list_uploaded_files(self._conversation_id)
        except Exception as e:
            return [], [f"the list of files couldn't be read ({e})"]
        if not uploaded:
            return [], []
        synced = self._synced_ids()
        copied, errors = [], []
        for file_id, name in self._unique_names(uploaded).items():
            if str(file_id) in synced:
                continue
            path = f"{self._sandbox.INPUT_DIR}/{name}"
            error = self._copy(file_id, path)
            if error is None:
                synced.add(str(file_id))
                copied.append(path)
            else:
                errors.append(f"{name} ({error})")
        if copied:
            errors.extend(self._save_synced_ids(synced))
        return copied, errors

    @staticmethod
    def _unique_names(uploaded: dict[Any, str]) -> dict[Any, str]:
        # A later file with an earlier file's name gets its id added, so neither overwrites the other.
        names, seen = {}, set()
        for file_id, name in uploaded.items():
            if name in seen:
                root, extension = posixpath.splitext(name)
                name = f"{root}_{file_id}{extension}"
            seen.add(name)
            names[file_id] = name
        return names

    def _save_synced_ids(self, synced: set[str]) -> list[str]:
        try:
            self._sandbox.put_file(self._synced_files_path, json.dumps(sorted(synced)).encode())
        except SandboxUnavailable:
            raise
        except SandboxError as e:
            return [f"the list of copied files couldn't be saved, so they may be copied again ({e})"]
        return []

    def _copy(self, file_id: Any, path: str) -> str | None:
        try:
            self._sandbox.put_file(path, self._repository.read_file(self._conversation_id, file_id))
        except SandboxUnavailable:
            raise
        except Exception as e:
            return str(e)
        return None

    def _synced_ids(self) -> set[str]:
        try:
            synced = json.loads(self._sandbox.get_file(self._synced_files_path) or b"[]")
        except (SandboxDisabled, SandboxUnavailable):
            raise
        except (SandboxError, ValueError):
            return set()
        return {str(file_id) for file_id in synced} if isinstance(synced, list) else set()
