import json
import mimetypes
import posixpath
from collections.abc import Callable
from typing import Any

from suvereo_common.sandbox import BaseSandbox, FileInfo, SandboxError

from suvereo_sandbox_docker.sandbox import DockerSandbox

KNOWN_FILES_PATH = f"{DockerSandbox.STATE_DIR}/known_output_files.json"
PREPARE_COMMAND = f"mkdir -p {DockerSandbox.OUTPUT_DIR} && cat {KNOWN_FILES_PATH} 2>/dev/null || true"
MAX_FILE_BYTES = 100_000_000


class OutputSender:
    def __init__(self, sandbox: BaseSandbox, attach: Callable[[str, bytes, str], Any]):
        self._sandbox = sandbox
        self._attach = attach
        self._known_hashes: dict[str, str] = {}

    def prepare(self) -> None:
        self._known_hashes = self._parse_known_hashes(self._sandbox.exec(PREPARE_COMMAND).stdout)

    def send_new_files(self) -> tuple[list[str], list[str]]:
        files = self._sandbox.list_files(DockerSandbox.OUTPUT_DIR)
        known_hashes = {file.path: file.sha256 for file in files if self._known_hashes.get(file.path) == file.sha256}
        sent_files, errors = [], []
        for file in files:
            if file.path in known_hashes:
                continue
            name = posixpath.relpath(file.path, DockerSandbox.OUTPUT_DIR).replace("/", "_")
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
            self._sandbox.put_file(KNOWN_FILES_PATH, json.dumps(known_hashes).encode())
        except SandboxError as e:
            return [f"the list of sent files couldn't be saved, so they may be sent again ({e})"]
        self._known_hashes = known_hashes
        return []

    @staticmethod
    def _parse_known_hashes(content: str) -> dict[str, str]:
        try:
            known_hashes = json.loads(content or "{}")
        except ValueError:
            return {}
        return known_hashes if isinstance(known_hashes, dict) else {}
