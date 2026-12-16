import shlex

from sandbox_mocks import MockFailingPutSandbox, MockSandbox, attach_calls, build_tool
from suvereo_agent_tools import RunPythonTool, RunShellTool
from suvereo_agent_tools.tools.sandbox.result_formatter import SENT_FILES_NOTICE
from suvereo_common.sandbox import ExecResult, SandboxError, SandboxUnavailable
from suvereo_sandbox_docker import DockerSandboxProvider
from suvereo_sandbox_docker.tools import (
    JobStatusTool,
    ListPackagesTool,
    ReadFileTool,
    StartJobTool,
    StopJobTool,
    WriteFileTool,
)
from suvereo_sandbox_docker.tools.list_packages_tool import LIST_PACKAGES_COMMAND
from suvereo_sandbox_docker.tools.read_file_tool import PRINT_LINES
from suvereo_sandbox_docker.tools.sandbox_jobs import SandboxJobs
from suvereo_sandbox_unix_base import UnixSandbox


class TestSandboxFullTools:
    def test_list_packages_lists_the_installed_python_packages(self):
        sandbox = MockSandbox(ExecResult(exit_code=0, stdout="pandas==2.2.3\n", stderr=""))

        output = build_tool(ListPackagesTool, sandbox).run()

        assert sandbox.calls == [("exec", LIST_PACKAGES_COMMAND)]
        assert "stdout:\npandas==2.2.3" in output

    def test_read_file_reads_the_requested_lines(self):
        sandbox = MockSandbox(ExecResult(exit_code=0, stdout="3\tc\n[9 lines in total]\n", stderr=""))

        output = build_tool(ReadFileTool, sandbox).run(path="my notes.txt", offset=3, limit=5)

        assert sandbox.calls == [("exec", f"awk -v first=3 -v last=7 {shlex.quote(PRINT_LINES)} 'my notes.txt'")]
        assert output == "Exit code: 0\nstdout:\n3\tc\n[9 lines in total]\n"

    def test_write_file_writes_relative_paths_into_the_workspace(self):
        sandbox = MockSandbox()

        output = build_tool(WriteFileTool, sandbox).run(path="notes/a.py", content="print('it\"s')")

        assert sandbox.files["/workspace/notes/a.py"] == b"print('it\"s')"
        assert output == "Exit code: 0\nstdout:\nWrote 13 characters to /workspace/notes/a.py.\n"

    def test_a_file_written_to_the_output_folder_is_sent(self):
        tool = build_tool(WriteFileTool, MockSandbox())

        output = tool.run(path=f"{UnixSandbox.OUTPUT_DIR}/report.csv", content="a,b")

        assert attach_calls(tool) == [(7, "report.csv", b"a,b", "text/csv")]
        assert output.endswith(f"Files sent to the user: report.csv. {SENT_FILES_NOTICE}")

    def test_a_file_that_cannot_be_written_is_reported_as_an_error(self):
        sandbox = MockFailingPutSandbox(SandboxError("Read-only file system: '/etc/x'"))

        output = build_tool(WriteFileTool, sandbox).run(path="/etc/x", content="x")

        assert output == "Exit code: 1\nstderr:\nRead-only file system: '/etc/x'\n"

    def test_write_file_reports_an_unreachable_sandbox_as_unavailable(self):
        sandbox = MockFailingPutSandbox(SandboxUnavailable("host down"))

        output = build_tool(WriteFileTool, sandbox).run(path="a.txt", content="x")

        assert output.startswith("The sandbox is unavailable, so the code couldn't be run: host down.")

    def test_start_job_starts_the_command_in_the_background(self, monkeypatch):
        monkeypatch.setattr(SandboxJobs, "new_id", staticmethod(lambda: "0123456789ab"))
        sandbox = MockSandbox(ExecResult(exit_code=0, stdout="Started job 0123456789ab.\n", stderr=""))

        output = build_tool(StartJobTool, sandbox).run(command="python train.py")

        assert sandbox.calls == [("exec", SandboxJobs.start_command("0123456789ab", "python train.py"))]
        assert output == "Exit code: 0\nstdout:\nStarted job 0123456789ab.\n"

    def test_job_status_and_stop_job_run_their_commands(self):
        sandbox = MockSandbox()

        build_tool(JobStatusTool, sandbox).run(job_id="0123456789ab")
        build_tool(StopJobTool, sandbox).run(job_id="0123456789ab")

        assert sandbox.calls == [
            ("exec", SandboxJobs.status_command("0123456789ab")),
            ("exec", SandboxJobs.stop_command("0123456789ab")),
        ]

    def test_a_malformed_job_id_never_reaches_the_sandbox(self):
        sandbox = MockSandbox()

        status = build_tool(JobStatusTool, sandbox).run(job_id="x; rm -rf /")
        stop = build_tool(StopJobTool, sandbox).run(job_id="../a")

        assert sandbox.calls == []
        assert status == "There is no job x; rm -rf /; jobs end when the sandbox restarts."
        assert stop == "There is no job ../a; jobs end when the sandbox restarts."

    def test_the_provider_offers_the_full_set(self):
        assert [
            RunPythonTool,
            RunShellTool,
            ListPackagesTool,
            ReadFileTool,
            WriteFileTool,
            StartJobTool,
            JobStatusTool,
            StopJobTool,
        ] == DockerSandboxProvider.TOOLS
