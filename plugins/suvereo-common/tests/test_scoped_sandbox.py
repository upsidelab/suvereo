from unittest.mock import MagicMock

import pytest
from suvereo_common.builder import AgentBuilder
from suvereo_common.injectors import BaseInjector
from suvereo_common.sandbox import BaseSandboxService, ExecResult, SandboxDisabled, ScopedSandbox


def _service() -> MagicMock:
    service = MagicMock(spec=BaseSandboxService)
    service.get.return_value.python.return_value = ExecResult(exit_code=0, stdout="2", stderr="")
    return service


def _builder(sandbox_service: type[BaseSandboxService] | None) -> AgentBuilder:
    config = MagicMock()
    config.sandbox_service = sandbox_service
    builder = AgentBuilder(agent_class=MagicMock(), config=config, conversation_id=7)
    builder._data_set_id = 3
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

    def test_file_calls_go_to_the_scopes_sandbox(self):
        service = _service()
        sandbox = ScopedSandbox(service, 3, "conversation:7")

        sandbox.put_file("/workspace/a.txt", b"a")
        sandbox.list_files()

        service.get.return_value.put_file.assert_called_once_with("/workspace/a.txt", b"a")
        service.get.return_value.list_files.assert_called_once_with("/workspace")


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
