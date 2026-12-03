import io
import json
import threading
from unittest.mock import patch

import pytest
from sandboxd import ctl
from sandboxd.server import SandboxDaemon


@pytest.fixture
def socket_path(work_dir):
    path = f"{work_dir}/sandboxd.sock"
    daemon = SandboxDaemon(path, work_dir, f"{work_dir}/.run")
    thread = threading.Thread(target=daemon.serve_forever, daemon=True)
    thread.start()
    yield path
    daemon.shutdown()
    daemon.server_close()


def _sandboxctl(socket_path, argv, stdin, capsys):
    with patch.object(ctl.settings, "SOCKET_PATH", socket_path), patch("sys.stdin", io.StringIO(stdin)):
        exit_code = ctl.main(argv)
    return exit_code, capsys.readouterr()


class TestDaemon:
    def test_sandboxctl_runs_stdin_in_the_session(self, socket_path, capsys):
        _sandboxctl(socket_path, ["python", "--timeout", "5"], "total = 40", capsys)

        exit_code, output = _sandboxctl(socket_path, ["python", "--timeout", "5"], "total + 2", capsys)

        assert exit_code == 0
        assert json.loads(output.out)["stdout"] == "42\n"

    def test_shell_and_python_share_the_workspace(self, socket_path, capsys):
        _sandboxctl(socket_path, ["shell", "--timeout", "5"], "echo shared > note.txt", capsys)

        _, output = _sandboxctl(socket_path, ["python", "--timeout", "5"], "open('note.txt').read()", capsys)

        assert json.loads(output.out)["stdout"] == "'shared\\n'\n"

    def test_an_invalid_request_gets_an_error(self, socket_path):
        assert "error" in ctl.send(socket_path, {"session": "ruby", "code": "", "timeout": 1})

    def test_sandboxctl_fails_when_the_daemon_is_unreachable(self, work_dir, capsys):
        exit_code, output = _sandboxctl(f"{work_dir}/missing.sock", ["shell", "--timeout", "5"], "ls", capsys)

        assert exit_code == 2
        assert "unreachable" in output.err
