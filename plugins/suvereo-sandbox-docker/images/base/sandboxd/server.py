import json
import os
import socketserver

from sandboxd.bash_session import BashSession
from sandboxd.python_session import PythonSession
from sandboxd.session import Session


class RequestHandler(socketserver.StreamRequestHandler):
    server: "SandboxDaemon"

    def handle(self) -> None:
        try:
            request = json.loads(self.rfile.readline())
            if not isinstance(request, dict):
                raise TypeError("the request must be a JSON object")
            if request.get("ping"):
                self._respond({"ok": True})
                return
            session = self.server.sessions[request["session"]]
            code, timeout = str(request["code"]), float(request["timeout"])
        except (ValueError, KeyError, TypeError) as error:
            self._respond({"error": f"Invalid request: {error!r}"})
            return
        try:
            self._respond(session.run(code, timeout))
        except Exception as error:
            self._respond({"error": f"The call failed: {error!r}"})

    def _respond(self, response: dict) -> None:
        self.wfile.write(json.dumps(response).encode() + b"\n")


class SandboxDaemon(socketserver.ThreadingUnixStreamServer):
    daemon_threads = True

    def __init__(self, socket_path: str, work_dir: str, run_dir: str, interrupt_grace: float = 5.0):
        os.makedirs(run_dir, mode=0o700, exist_ok=True)
        if os.path.exists(socket_path):
            os.remove(socket_path)
        self.sessions: dict[str, Session] = {
            "shell": BashSession(work_dir, run_dir, interrupt_grace),
            "python": PythonSession(work_dir, run_dir, interrupt_grace),
        }
        super().__init__(socket_path, RequestHandler)

    def server_close(self) -> None:
        super().server_close()
        for session in self.sessions.values():
            session.stop()
