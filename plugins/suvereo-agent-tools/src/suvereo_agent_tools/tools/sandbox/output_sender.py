import json
import mimetypes
import re
from collections.abc import Callable
from typing import Any

from suvereo_common.sandbox import BaseSandbox, FileInfo, SandboxDisabled, SandboxError, SandboxUnavailable

KNOWN_FILES_NAME = "known_output_files.json"
MAX_FILE_BYTES = 100_000_000
PATH_SEPARATORS = re.compile(r"[\\/]+")


class OutputSender:
    def __init__(
        self, sandbox: BaseSandbox, sandbox_class: type[BaseSandbox], attach: Callable[[str, bytes, str], Any]
    ):
        self._sandbox = sandbox
        self._output_dir = sandbox_class.OUTPUT_DIR
        self._known_files_path = f"{sandbox_class.STATE_DIR}/{KNOWN_FILES_NAME}"
        self._attach = attach
        self._known_hashes: dict[str, str] = {}

    def prepare(self) -> None:
        try:
            content = self._sandbox.get_file(self._known_files_path)
        except (SandboxDisabled, SandboxUnavailable):
            raise
        except SandboxError:
            content = b""
        self._known_hashes = self._parse_known_hashes(content)

    def send_new_files(self) -> tuple[list[str], list[str]]:
        files = self._sandbox.list_files(self._output_dir)
        known_hashes = {file.path: file.sha256 for file in files if self._known_hashes.get(file.path) == file.sha256}
        sent_files, errors = [], []
        for file in files:
            if file.path in known_hashes:
                continue
            name = self._name(file)
            error = self._send_file(file, name)
            if error is None:
                sent_files.append(name)
            else:
                errors.append(f"{name} ({error})")
            if error is None or file.size > MAX_FILE_BYTES:
                known_hashes[file.path] = file.sha256
        if known_hashes != self._known_hashes:
            errors.extend(self._save_known_hashes(known_hashes))
        return sent_files, errors

    def _name(self, file: FileInfo) -> str:
        relative_path = file.path.removeprefix(self._output_dir).lstrip("\\/")
        return PATH_SEPARATORS.sub("_", relative_path)

    def _send_file(self, file: FileInfo, name: str) -> str | None:
        if file.size > MAX_FILE_BYTES:
            return f"over {MAX_FILE_BYTES // 1_000_000} MB, so it won't be sent"
        try:
            content_type = mimetypes.guess_type(name)[0] or "application/octet-stream"
            self._attach(name, self._sandbox.get_file(file.path), content_type)
        except Exception as e:
            return str(e)
        return None

    def _save_known_hashes(self, known_hashes: dict[str, str]) -> list[str]:
        try:
            self._sandbox.put_file(self._known_files_path, json.dumps(known_hashes).encode())
        except SandboxError as e:
            return [f"the list of sent files couldn't be saved, so they may be sent again ({e})"]
        self._known_hashes = known_hashes
        return []

    @staticmethod
    def _parse_known_hashes(content: bytes) -> dict[str, str]:
        try:
            known_hashes = json.loads(content or b"{}")
        except ValueError:
            return {}
        return known_hashes if isinstance(known_hashes, dict) else {}
