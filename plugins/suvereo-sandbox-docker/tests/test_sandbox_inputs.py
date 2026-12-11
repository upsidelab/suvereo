from sandbox_mocks import MockSandbox, build_tool
from suvereo_agent_tools import RunPythonTool
from suvereo_sandbox_docker import DockerSandbox

INPUT_DIR = DockerSandbox.INPUT_DIR


def _tool(sandbox: MockSandbox, uploaded: dict[int, str], contents: dict[int, bytes]) -> RunPythonTool:
    tool = build_tool(RunPythonTool, sandbox)
    repository = tool._injector.repositories.conversation
    repository.list_uploaded_files.return_value = uploaded
    repository.read_file.side_effect = lambda conversation_id, file_id: contents[file_id]
    return tool


class TestInputSync:
    def test_files_the_user_sent_are_copied_to_the_inputs_folder(self):
        sandbox = MockSandbox()

        output = _tool(sandbox, {3: "sales.csv"}, {3: b"month,total\n"}).run(code="print(1)")

        assert sandbox.files[f"{INPUT_DIR}/sales.csv"] == b"month,total\n"
        assert output.startswith(f"Files from the user copied into the sandbox: {INPUT_DIR}/sales.csv\nExit code: 0")

    def test_each_file_is_copied_once(self):
        sandbox = MockSandbox()
        tool = _tool(sandbox, {3: "sales.csv"}, {3: b"month,total\n"})
        tool.run(code="print(1)")
        tool._injector.repositories.conversation.list_uploaded_files.return_value = {3: "sales.csv", 4: "costs.csv"}
        tool._injector.repositories.conversation.read_file.side_effect = lambda conversation_id, file_id: b"new"

        output = tool.run(code="print(1)")

        assert sandbox.files[f"{INPUT_DIR}/sales.csv"] == b"month,total\n"
        assert sandbox.files[f"{INPUT_DIR}/costs.csv"] == b"new"
        assert output.startswith(f"Files from the user copied into the sandbox: {INPUT_DIR}/costs.csv\n")

    def test_a_file_that_cannot_be_read_is_reported_and_tried_again(self):
        sandbox = MockSandbox()
        tool = _tool(sandbox, {3: "sales.csv"}, {})

        first = tool.run(code="print(1)")
        tool._injector.repositories.conversation.read_file.side_effect = lambda conversation_id, file_id: b"ok"
        second = tool.run(code="print(1)")

        assert first.startswith("Files from the user that couldn't be copied into the sandbox: sales.csv (3)\n")
        assert second.startswith(f"Files from the user copied into the sandbox: {INPUT_DIR}/sales.csv\n")

    def test_a_file_with_an_earlier_files_name_gets_its_id_added(self):
        sandbox = MockSandbox()

        output = _tool(sandbox, {3: "sales.csv", 5: "sales.csv"}, {3: b"jan", 5: b"feb"}).run(code="print(1)")

        assert (sandbox.files[f"{INPUT_DIR}/sales.csv"], sandbox.files[f"{INPUT_DIR}/sales_5.csv"]) == (b"jan", b"feb")
        assert output.startswith(
            f"Files from the user copied into the sandbox: {INPUT_DIR}/sales.csv, {INPUT_DIR}/sales_5.csv\n"
        )

    def test_no_uploads_leave_the_sandbox_alone(self):
        sandbox = MockSandbox()

        _tool(sandbox, {}, {}).run(code="print(1)")

        assert sandbox.calls == [("python", "print(1)")]
        assert not any(path.startswith(INPUT_DIR) for path in sandbox.files)
