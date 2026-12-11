import hashlib
import json
import threading
from unittest.mock import MagicMock, PropertyMock

import pytest
from sandbox_mocks import KNOWN_FILES_PATH, MockSandbox, attach_calls, build_tool
from suvereo_agent_tools import RunPythonTool, RunShellTool
from suvereo_agent_tools.tools.sandbox import output_sender
from suvereo_agent_tools.tools.sandbox.base_sandbox_tool import SANDBOX_DISABLED_MESSAGE
from suvereo_agent_tools.tools.sandbox.result_formatter import (
    MAX_OUTPUT_CHARACTERS,
    RESET_NOTICE,
    SENT_FILES_NOTICE,
    TIMEOUT_NOTICE,
    WORKSPACE_CLEARED_NOTICE,
)
from suvereo_common.sandbox import ExecResult, SandboxDisabled, SandboxError, SandboxUnavailable
from suvereo_sandbox_docker import DockerSandbox


def _sha256(content: bytes) -> str:
    return hashlib.sha256(content).hexdigest()


class TestSandboxTools:
    def test_the_description_names_the_sandboxs_output_folder(self):
        tool = build_tool(RunPythonTool, MockSandbox())

        assert f"Save files for the user to {DockerSandbox.OUTPUT_DIR}:" in tool.DESCRIPTION
        assert "{output_dir}" in RunPythonTool.DESCRIPTION

    def test_without_a_sandbox_the_tool_is_built_and_says_the_sandbox_is_off(self):
        injector = MagicMock()
        type(injector).sandbox = PropertyMock(side_effect=SandboxDisabled())
        tool = RunShellTool(
            data_set_id=1, conversation_id=7, llm=MagicMock(), injector=injector, llm_registry=MagicMock()
        )

        assert "Save files for the user to the sandbox's output folder:" in tool.DESCRIPTION
        assert tool.run(command="ls") == SANDBOX_DISABLED_MESSAGE

    def test_run_python_runs_the_code_in_the_python_session(self):
        sandbox = MockSandbox(ExecResult(exit_code=0, stdout="42\n", stderr=""))

        output = build_tool(RunPythonTool, sandbox).run(code="print(42)")

        assert sandbox.calls == [("python", "print(42)")]
        assert output == "Exit code: 0\nstdout:\n42\n"

    def test_run_shell_runs_the_command_in_the_shell_session(self):
        sandbox = MockSandbox(ExecResult(exit_code=1, stdout="", stderr="no such file\n"))

        output = build_tool(RunShellTool, sandbox).run(command="cat missing")

        assert sandbox.calls == [("shell", "cat missing")]
        assert output == "Exit code: 1\nstderr:\nno such file\n"

    def test_new_and_changed_output_files_are_attached(self):
        sandbox = MockSandbox(
            writes={f"{DockerSandbox.OUTPUT_DIR}/chart.png": b"new", f"{DockerSandbox.OUTPUT_DIR}/report.csv": b"a,b"}
        )
        sent = {
            f"{DockerSandbox.OUTPUT_DIR}/report.csv": _sha256(b"a"),
            f"{DockerSandbox.OUTPUT_DIR}/notes.txt": _sha256(b"same"),
        }
        sandbox.files = {
            f"{DockerSandbox.OUTPUT_DIR}/report.csv": b"a",
            f"{DockerSandbox.OUTPUT_DIR}/notes.txt": b"same",
            KNOWN_FILES_PATH: json.dumps(sent).encode(),
        }
        tool = build_tool(RunPythonTool, sandbox)

        output = tool.run(code="save()")

        assert attach_calls(tool) == [(7, "chart.png", b"new", "image/png"), (7, "report.csv", b"a,b", "text/csv")]
        assert output.endswith(f"Files sent to the user: chart.png, report.csv. {SENT_FILES_NOTICE}")

    def test_files_are_sent_once(self):
        sandbox = MockSandbox(writes={f"{DockerSandbox.OUTPUT_DIR}/chart.png": b"same"})
        tool = build_tool(RunPythonTool, sandbox)

        tool.run(code="save()")
        tool.run(code="save()")

        assert attach_calls(tool) == [(7, "chart.png", b"same", "image/png")]

    def test_files_written_between_calls_are_sent_on_the_next_call(self):
        sandbox = MockSandbox()
        tool = build_tool(RunShellTool, sandbox)
        tool.run(command="nohup job &")
        sandbox.files[f"{DockerSandbox.OUTPUT_DIR}/job.csv"] = b"done"

        tool.run(command="true")

        assert attach_calls(tool) == [(7, "job.csv", b"done", "text/csv")]

    def test_a_file_that_failed_to_attach_is_reported_and_retried(self):
        sandbox = MockSandbox(writes={f"{DockerSandbox.OUTPUT_DIR}/chart.png": b"png"})
        tool = build_tool(RunPythonTool, sandbox)
        tool._injector.repositories.conversation.attach_file.side_effect = [OSError("disk full"), None]

        first = tool.run(code="save()")
        second = tool.run(code="pass")

        assert first.endswith("Problems sending files: chart.png (disk full)")
        assert second.endswith(f"Files sent to the user: chart.png. {SENT_FILES_NOTICE}")

    def test_a_sandbox_error_after_the_run_keeps_the_result(self):
        sandbox = MockSandbox(ExecResult(exit_code=0, stdout="ran\n", stderr=""))
        sandbox.list_files = MagicMock(side_effect=SandboxError("unreachable"))

        output = build_tool(RunPythonTool, sandbox).run(code="print('ran')")

        assert (
            output
            == "Exit code: 0\nstdout:\nran\n\nProblems sending files: the output folder couldn't be read (unreachable)"
        )

    def test_parallel_calls_in_a_conversation_attach_a_file_once(self):
        sandbox = MockSandbox(writes={f"{DockerSandbox.OUTPUT_DIR}/chart.png": b"png"})
        sandbox.delay = 0.05
        python_tool, shell_tool = build_tool(RunPythonTool, sandbox), build_tool(RunShellTool, sandbox)
        shell_tool._injector = python_tool._injector
        calls = [
            threading.Thread(target=python_tool.run, kwargs={"code": "save()"}),
            threading.Thread(target=shell_tool.run, kwargs={"command": "true"}),
        ]

        for call in calls:
            call.start()
        for call in calls:
            call.join()

        assert attach_calls(python_tool) == [(7, "chart.png", b"png", "image/png")]

    def test_a_file_over_the_size_limit_is_reported_once_and_not_read(self, monkeypatch):
        monkeypatch.setattr(output_sender, "MAX_FILE_BYTES", 2)
        sandbox = MockSandbox(writes={f"{DockerSandbox.OUTPUT_DIR}/big.csv": b"abc"})
        tool = build_tool(RunPythonTool, sandbox)

        first = tool.run(code="save()")
        second = tool.run(code="pass")

        assert "Problems sending files: big.csv (over" in first
        assert "Problems sending files" not in second
        assert f"{DockerSandbox.OUTPUT_DIR}/big.csv" not in sandbox.reads

    def test_files_in_subfolders_keep_their_folder_in_the_name(self):
        sandbox = MockSandbox(writes={f"{DockerSandbox.OUTPUT_DIR}/q1/report.csv": b"a"})
        tool = build_tool(RunPythonTool, sandbox)

        tool.run(code="save()")

        assert attach_calls(tool) == [(7, "q1_report.csv", b"a", "text/csv")]

    def test_a_broken_sent_files_list_counts_as_empty(self):
        sandbox = MockSandbox()
        sandbox.files = {f"{DockerSandbox.OUTPUT_DIR}/chart.png": b"png", KNOWN_FILES_PATH: b"not json"}
        tool = build_tool(RunPythonTool, sandbox)

        tool.run(code="pass")

        assert attach_calls(tool) == [(7, "chart.png", b"png", "image/png")]

    def test_unknown_file_types_are_attached_as_binary(self):
        sandbox = MockSandbox(writes={f"{DockerSandbox.OUTPUT_DIR}/data.unknownext": b"x"})
        tool = build_tool(RunShellTool, sandbox)

        tool.run(command="save")

        assert attach_calls(tool) == [(7, "data.unknownext", b"x", "application/octet-stream")]

    def test_long_output_keeps_its_head_and_tail(self):
        stdout = "a" * MAX_OUTPUT_CHARACTERS + "b" * 100
        sandbox = MockSandbox(ExecResult(exit_code=0, stdout=stdout, stderr=""))

        output = build_tool(RunPythonTool, sandbox).run(code="spam()")

        assert "[... 100 characters cut ...]" in output
        assert output.endswith("b" * 100)

    def test_a_reset_and_a_timeout_are_reported(self):
        result = ExecResult(exit_code=124, stdout="", stderr="", timed_out=True, state_reset=True)

        output = build_tool(RunShellTool, MockSandbox(result)).run(command="sleep 100")

        assert output == f"{RESET_NOTICE}\n{TIMEOUT_NOTICE}\nExit code: 124"

    def test_a_cleared_workspace_is_reported_instead_of_the_reset(self):
        result = ExecResult(exit_code=0, stdout="", stderr="", state_reset=True, workspace_cleared=True)

        output = build_tool(RunShellTool, MockSandbox(result)).run(command="ls")

        assert output == f"{WORKSPACE_CLEARED_NOTICE}\nExit code: 0"

    @pytest.mark.parametrize(
        ("error", "expected"),
        [
            (SandboxDisabled(), "The sandbox is turned off for this agent or data set"),
            (SandboxUnavailable("host down"), "The sandbox is unavailable, so the code couldn't be run: host down."),
        ],
    )
    def test_sandbox_errors_are_returned_as_text(self, error, expected):
        sandbox = MockSandbox()
        sandbox.python = MagicMock(side_effect=error)

        output = build_tool(RunPythonTool, sandbox).run(code="print(1)")

        assert output.startswith(expected)
