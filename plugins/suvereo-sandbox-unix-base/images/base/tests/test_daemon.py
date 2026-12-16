import io
import json
import os
import threading
import time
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


def _framed(content: bytes) -> io.TextIOWrapper:
    return io.TextIOWrapper(io.BytesIO(f"{len(content)}\n".encode() + content))


def _sandboxctl(socket_path, argv, stdin, capsys):
    data = stdin if isinstance(stdin, bytes) else stdin.encode()
    output_dir = f"{os.path.dirname(socket_path)}/output"
    with (
        patch.object(ctl.settings, "SOCKET_PATH", socket_path),
        patch.object(ctl.settings, "OUTPUT_DIR", output_dir),
        patch("sys.stdin", _framed(data)),
    ):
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

    def test_sandboxctl_recreates_a_deleted_output_folder(self, socket_path, work_dir, capsys):
        _sandboxctl(socket_path, ["shell", "--timeout", "5"], "rm -rf output", capsys)

        exit_code, _ = _sandboxctl(socket_path, ["list", f"{work_dir}/output"], "", capsys)

        assert exit_code == 0
        assert os.path.isdir(f"{work_dir}/output")

    def test_an_invalid_request_gets_an_error(self, socket_path):
        assert "error" in ctl.send(socket_path, {"session": "ruby", "code": "", "timeout": 1})

    def test_sandboxctl_fails_when_the_daemon_is_unreachable(self, work_dir, capsys):
        exit_code, output = _sandboxctl(f"{work_dir}/missing.sock", ["shell", "--timeout", "5"], "ls", capsys)

        assert exit_code == 2
        assert "unreachable" in output.err

    def test_ping_answers_while_a_session_is_busy(self, socket_path, work_dir):
        request = {"session": "shell", "code": "touch started; sleep 2", "timeout": 5}
        busy = threading.Thread(target=ctl.send, args=(socket_path, request))
        busy.start()
        while not os.path.exists(f"{work_dir}/started"):
            time.sleep(0.01)

        answer = ctl.send(socket_path, {"ping": True})
        still_busy = busy.is_alive()
        busy.join()

        assert (answer, still_busy) == ({"ok": True}, True)

    def test_a_request_that_is_not_an_object_gets_an_error(self, socket_path):
        assert "error" in ctl.send(socket_path, [])

    def test_files_round_trip(self, socket_path, work_dir, capsysbinary):
        content = bytes(range(256))
        path = f"{work_dir}/output/chart.png"

        assert _sandboxctl(socket_path, ["put", path], content, capsysbinary)[0] == 0
        exit_code, output = _sandboxctl(socket_path, ["get", path], b"", capsysbinary)

        assert (exit_code, output.out) == (0, content)

    def test_list_files_gives_sizes_and_hashes(self, socket_path, work_dir, capsys):
        _sandboxctl(socket_path, ["put", f"{work_dir}/output/a.txt"], b"abc", capsys)

        _, output = _sandboxctl(socket_path, ["list", f"{work_dir}/output"], b"", capsys)

        assert json.loads(output.out) == [
            {
                "path": f"{work_dir}/output/a.txt",
                "size": 3,
                "sha256": "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
            }
        ]

    def test_getting_a_missing_file_fails(self, socket_path, work_dir, capsys):
        exit_code, output = _sandboxctl(socket_path, ["get", f"{work_dir}/missing"], b"", capsys)

        assert exit_code == 1
        assert "No such file" in output.err

    def test_short_input_is_rejected(self, socket_path, work_dir, capsys):
        with patch("sys.stdin", io.TextIOWrapper(io.BytesIO(b"10\nabc"))):
            assert ctl.main(["put", f"{work_dir}/a.txt"]) == 1

    def test_listing_a_missing_directory_fails(self, socket_path, work_dir, capsys):
        exit_code, output = _sandboxctl(socket_path, ["list", f"{work_dir}/ouput"], b"", capsys)

        assert exit_code == 1
        assert "No such directory" in output.err

    def test_listing_skips_files_it_cannot_read(self, socket_path, work_dir, capsys):
        _sandboxctl(socket_path, ["put", f"{work_dir}/output/a.txt"], b"abc", capsys)
        _sandboxctl(socket_path, ["put", f"{work_dir}/output/locked.txt"], b"x", capsys)
        os.chmod(f"{work_dir}/output/locked.txt", 0)

        _, output = _sandboxctl(socket_path, ["list", f"{work_dir}/output"], b"", capsys)

        assert [file["path"] for file in json.loads(output.out)] == [f"{work_dir}/output/a.txt"]
