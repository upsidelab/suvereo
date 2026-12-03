import os
import threading
import time
from pathlib import Path

import pytest

from tests.conftest import requires_bash_4


class TestBashSession:
    def test_cwd_env_and_functions_carry_over(self, shell, work_dir):
        shell.run("mkdir data && cd data && export NAME=sandbox && greet() { echo hi $1; }", 5)

        result = shell.run("pwd; echo $NAME; greet you", 5)

        assert result["stdout"].splitlines() == [f"{work_dir}/data", "sandbox", "hi you"]
        assert result["state_reset"] is False

    def test_exit_code_and_stderr(self, shell):
        result = shell.run("echo out; echo err >&2; false", 5)

        assert result == {
            "exit_code": 1,
            "stdout": "out\n",
            "stderr": "err\n",
            "timed_out": False,
            "state_reset": False,
        }

    def test_timeout_interrupts_and_the_session_survives(self, shell):
        shell.run("export KEPT=1", 5)

        result = shell.run("sleep 10; echo not reached", 0.3)

        assert (result["timed_out"], result["state_reset"], result["exit_code"]) == (True, False, 130)
        assert result["stdout"] == ""
        assert shell.run("echo $KEPT", 5)["stdout"] == "1\n"

    def test_a_command_that_ignores_the_interrupt_restarts_the_session(self, shell, work_dir):
        shell.run("export KEPT=1; cd /", 5)

        result = shell.run("trap '' INT; sleep 10", 0.3)

        assert (result["timed_out"], result["state_reset"], result["exit_code"]) == (True, True, 137)
        after = shell.run('echo "[$KEPT]"; pwd', 5)
        assert after["stdout"].splitlines() == ["[]", work_dir]
        assert after["state_reset"] is False

    def test_exit_ends_the_session_and_reports_the_reset(self, shell):
        result = shell.run("exit 3", 5)

        assert (result["exit_code"], result["state_reset"]) == (3, True)
        assert shell.run("echo back", 5) == {
            "exit_code": 0,
            "stdout": "back\n",
            "stderr": "",
            "timed_out": False,
            "state_reset": False,
        }

    def test_background_jobs_keep_running(self, shell, work_dir):
        shell.run("(sleep 0.3; echo done > bg.txt) &", 5)

        time.sleep(1.5)

        assert shell.run("cat bg.txt", 5)["stdout"] == "done\n"

    def test_concurrent_calls_run_one_after_another(self, shell):
        shell.run("n=0", 5)
        results = []

        def call() -> None:
            results.append(shell.run("n=$((n+1)); sleep 0.1; echo $n", 5)["stdout"])

        threads = [threading.Thread(target=call) for _ in range(4)]
        started = time.monotonic()
        for thread in threads:
            thread.start()
        for thread in threads:
            thread.join()

        assert sorted(results) == ["1\n", "2\n", "3\n", "4\n"]
        assert time.monotonic() - started >= 0.4

    def test_calls_work_after_user_code_deletes_the_run_dir(self, shell, work_dir):
        shell.run(f"rm -rf {work_dir}/.run", 5)

        assert shell.run("echo ok", 5)["stdout"] == "ok\n"

    @pytest.mark.parametrize("timeout", [float("nan"), float("inf"), 0])
    def test_an_invalid_timeout_is_rejected_before_running(self, shell, timeout):
        with pytest.raises(ValueError):
            shell.run("touch ran", timeout)

    def test_an_unexpected_error_restarts_the_session_instead_of_desyncing_it(self, shell, monkeypatch):
        shell.run("export KEPT=1", 5)
        monkeypatch.setattr(shell, "_read_status", lambda deadline: (_ for _ in ()).throw(OSError("boom")))

        with pytest.raises(OSError):
            shell.run("sleep 0.2; echo late", 5)
        monkeypatch.undo()

        after = shell.run('echo "[$KEPT]"', 5)
        assert (after["stdout"], after["state_reset"]) == ("[]\n", True)

    @pytest.mark.parametrize(
        "code",
        [
            "set -e; false; echo not reached",
            pytest.param(
                "inner() { false; echo not reached; }; outer() { inner; echo not reached; }; set -e; outer; echo not reached",
                marks=requires_bash_4,
            ),
        ],
    )
    def test_set_e_ends_the_call_and_keeps_the_session(self, shell, code):
        shell.run("export KEPT=1", 5)

        failed = shell.run(code, 5)

        assert (failed["exit_code"], failed["stdout"], failed["state_reset"]) == (1, "", False)
        assert shell.run("false; echo $KEPT", 5)["stdout"] == "1\n"

    def test_set_u_lasts_only_one_call(self, shell):
        shell.run("set -u", 5)

        assert shell.run('echo "[$UNSET]"', 5)["stdout"] == "[]\n"

    @requires_bash_4
    @pytest.mark.parametrize(
        "code", ["f() { sleep 10; }; f; f; f; echo not reached", "f() { sleep 10; }; while true; do f; done"]
    )
    def test_timeout_inside_functions_ends_the_call_and_keeps_the_session(self, shell, code):
        shell.run("export KEPT=1", 5)

        result = shell.run(code, 0.3)

        assert (result["exit_code"], result["stdout"], result["timed_out"], result["state_reset"]) == (
            130,
            "",
            True,
            False,
        )
        assert shell.run("echo $KEPT", 5)["stdout"] == "1\n"

    def test_user_functions_named_like_the_protocols_commands_are_ignored(self, shell):
        shell.run("echo() { :; }; source() { :; }", 5)

        assert shell.run("printf ok", 5)["stdout"] == "ok"

    def test_a_session_killed_by_a_signal_reports_a_shell_exit_code(self, shell):
        result = shell.run("kill -9 $$", 5)

        assert (result["exit_code"], result["state_reset"]) == (137, True)

    def test_background_jobs_end_with_their_session(self, shell, work_dir):
        shell.run("sleep 300 & echo $! > job.pid", 5)

        shell.run("exit 2", 5)

        pid = int(Path(f"{work_dir}/job.pid").read_text())
        time.sleep(0.1)
        with pytest.raises(ProcessLookupError):
            os.kill(pid, 0)
