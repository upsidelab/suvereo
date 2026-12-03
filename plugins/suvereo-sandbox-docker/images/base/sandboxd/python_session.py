import json
import os
import sys

from sandboxd.session import CallFiles, Session

WORKER_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "python_worker.py")


class PythonSession(Session):
    def _command(self) -> list[str]:
        return [sys.executable, "-u", WORKER_PATH]

    def _environment(self) -> dict[str, str]:
        return {**super()._environment(), "SANDBOXD_TOKEN": self._token}

    def _request(self, files: CallFiles) -> str:
        return json.dumps({"script": files.script, "out": files.out, "err": files.err}) + "\n"
