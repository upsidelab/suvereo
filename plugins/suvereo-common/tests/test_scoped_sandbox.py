from unittest.mock import MagicMock

import pytest
from sandbox_tool_mocks import MockSandboxTool, MockUnbuildableSandboxTool
from suvereo_common.builder import AgentBuilder
from suvereo_common.config import FileToolConfig
from suvereo_common.injectors import BaseInjector
from suvereo_common.sandbox import BaseSandboxService, ExecResult, SandboxDisabled, SandboxUnavailable, ScopedSandbox


def _service() -> MagicMock:
    service = MagicMock(spec=BaseSandboxService)
    service.get.return_value.python.return_value = ExecResult(exit_code=0, stdout="2", stderr="")
    service.report_reset.side_effect = lambda data_set_id, scope, result: result
    return service


def _builder(sandbox_service: type[BaseSandboxService] | None) -> AgentBuilder:
    config = MagicMock()
    config.sandbox_service = sandbox_service
    builder = AgentBuilder(agent_class=MagicMock(), config=config, conversation_id=7)
    builder._data_set_id = 3
    builder._llm_registry = MagicMock()
    builder._sandbox_service = sandbox_service
    return builder


class TestScopedSandbox:
    def test_nothing_starts_until_the_first_call(self):
        service = _service()

        ScopedSandbox(service, 3, "conversation:7")

        service.get.assert_not_called()

    def test_every_call_gets_the_scopes_sandbox_from_the_service(self):
        service = _service()
        sandbox = ScopedSandbox(service, 3, "conversation:7")

        sandbox.python("1 + 1")
        result = sandbox.python("1 + 1")

        assert result.stdout == "2"
        assert service.get.call_count == 2
        service.get.assert_called_with(3, "conversation:7")
        service.get.return_value.python.assert_called_with("1 + 1", None)

    def test_folders_come_from_the_providers_sandbox_class_without_starting_a_sandbox(self):
        service = _service()
        service.sandbox_class.return_value.OUTPUT_DIR = "/out"
        sandbox = ScopedSandbox(service, 3, "conversation:7")

        assert sandbox.OUTPUT_DIR == "/out"
        service.sandbox_class.assert_called_once_with(3)
        service.get.assert_not_called()

    def test_shell_and_python_results_report_a_restart(self):
        service = _service()
        reported = ExecResult(exit_code=0, stdout="2", stderr="", state_reset=True)
        service.report_reset.side_effect = None
        service.report_reset.return_value = reported

        result = ScopedSandbox(service, 3, "conversation:7").python("1 + 1")

        assert result is reported
        service.report_reset.assert_called_once_with(3, "conversation:7", service.get.return_value.python.return_value)

    def test_the_default_service_reports_no_restart(self):
        result = ExecResult(exit_code=0, stdout="", stderr="")

        assert BaseSandboxService.report_reset(MagicMock(), 3, "conversation:7", result) is result

    def test_file_calls_go_to_the_scopes_sandbox(self):
        service = _service()
        sandbox = ScopedSandbox(service, 3, "conversation:7")

        sandbox.put_file("/workspace/a.txt", b"a")
        sandbox.list_files()

        service.get.return_value.put_file.assert_called_once_with("/workspace/a.txt", b"a")
        service.get.return_value.list_files.assert_called_once_with(None)


class DomainInjector(BaseInjector):
    chat_history = None
    memory_compactor = None
    tool_scratchpad = None


class TestBuilderSandbox:
    def test_no_sandbox_without_a_sandbox_service(self):
        injector = DomainInjector(repositories=MagicMock())

        _builder(None)._inject_sandbox(injector)

        with pytest.raises(SandboxDisabled):
            _ = injector.sandbox

    def test_any_injector_gets_the_conversations_sandbox(self):
        service_class = MagicMock(return_value=_service())
        injector = DomainInjector(repositories=MagicMock())

        _builder(service_class)._inject_sandbox(injector)
        injector.sandbox.shell("ls")

        assert isinstance(injector.sandbox, ScopedSandbox)
        service_class.return_value.get.assert_called_once_with(3, "conversation:7")


class TestBuilderSandboxTools:
    def test_the_providers_tools_are_added_to_the_agents_tools(self):
        service_class = MagicMock()
        service_class.return_value.tools.return_value = [MockSandboxTool]
        builder = _builder(service_class)
        builder._config.tools = []

        tools = builder._build_tools(default_llm=MagicMock(), injector=MagicMock())

        assert [type(tool) for tool in tools] == [MockSandboxTool]
        assert tools[0]._conversation_id == 7
        service_class.return_value.tools.assert_called_once_with(3)

    def test_an_agent_tool_with_the_same_name_wins(self):
        service_class = MagicMock()
        service_class.return_value.tools.return_value = [MockSandboxTool]
        builder = _builder(service_class)
        builder._config.tools = [FileToolConfig(tool_class=MockSandboxTool)]

        assert len(builder._build_tools(default_llm=MagicMock(), injector=MagicMock())) == 1

    @pytest.mark.parametrize("error", [SandboxDisabled(), SandboxUnavailable("not installed")])
    def test_no_sandbox_tools_without_a_usable_provider(self, error):
        service_class = MagicMock()
        service_class.return_value.tools.side_effect = error
        builder = _builder(service_class)
        builder._config.tools = []

        assert builder._build_tools(default_llm=MagicMock(), injector=MagicMock()) == []

    def test_no_sandbox_tools_when_one_can_not_be_built(self):
        service_class = MagicMock()
        service_class.return_value.tools.return_value = [MockSandboxTool, MockUnbuildableSandboxTool]
        builder = _builder(service_class)
        builder._config.tools = []

        assert builder._build_tools(default_llm=MagicMock(), injector=MagicMock()) == []

    def test_no_sandbox_tools_without_a_sandbox_service(self):
        builder = _builder(None)
        builder._config.tools = []

        assert builder._build_tools(default_llm=MagicMock(), injector=MagicMock()) == []
