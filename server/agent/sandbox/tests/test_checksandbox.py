import pytest
from django.core.management import CommandError, call_command
from suvereo_common.sandbox import ExecResult, SandboxUnavailable

from agent.management.commands.checksandbox import NETWORK_PROBE, ROOT_MOUNT_OPTIONS
from agent.sandbox.tests.sandbox_mocks import MockSandbox, MockSandboxProvider
from pecl import settings

SHELL_OUTPUT = {
    'echo "$PWD $SUVEREO_CHECK"': "/tmp 1\n",
    "echo alive": "alive\n",
    ROOT_MOUNT_OPTIONS: "ro\n",
    "id -u": "1000\n",
}


class MockHealthySandbox(MockSandbox):
    network_output = "blocked\n"

    def __init__(self, ref: str):
        super().__init__(ref)
        self.files: dict[str, bytes] = {}

    def shell(self, command: str, timeout: int | None = None) -> ExecResult:
        return ExecResult(exit_code=0, stdout=SHELL_OUTPUT.get(command, ""), stderr="", timed_out=command == "sleep 10")

    def python(self, code: str, timeout: int | None = None) -> ExecResult:
        outputs = {"print(check_value + 1)": "42\n", NETWORK_PROBE: self.network_output}
        return ExecResult(exit_code=0, stdout=outputs.get(code, ""), stderr="")

    def put_file(self, path: str, content: bytes) -> None:
        self.files[path] = content

    def get_file(self, path: str) -> bytes:
        return self.files[path]


class MockConnectedSandbox(MockHealthySandbox):
    network_output = "connected\n"


class MockUnreachableSandbox(MockHealthySandbox):
    def python(self, code: str, timeout: int | None = None) -> ExecResult:
        raise SandboxUnavailable("The sandbox is unreachable.")


@pytest.fixture
def sandbox_class(monkeypatch):
    def use(cls: type[MockSandbox]) -> None:
        monkeypatch.setattr(MockSandboxProvider, "attach", lambda self, ref: cls(ref))

    return use


class TestCheckSandbox:
    def test_a_healthy_sandbox_passes_and_is_removed(self, sandbox_class, capsys):
        sandbox_class(MockHealthySandbox)

        call_command("checksandbox")

        output = capsys.readouterr().out
        assert "FAILED" not in output
        assert "The sandbox works." in output
        assert MockSandboxProvider.alive == set()

    def test_a_sandbox_with_network_fails_and_is_removed(self, sandbox_class):
        sandbox_class(MockConnectedSandbox)

        with pytest.raises(CommandError, match="Failed checks: No network."):
            call_command("checksandbox")

        assert MockSandboxProvider.alive == set()

    def test_a_check_that_raises_is_reported_as_failed(self, sandbox_class, capsys):
        sandbox_class(MockUnreachableSandbox)

        with pytest.raises(CommandError, match="Failed checks: Python keeps state, No network."):
            call_command("checksandbox")

        assert "Python keeps state: FAILED (The sandbox is unreachable.)" in capsys.readouterr().out

    def test_a_provider_that_cannot_start_fails(self):
        with pytest.raises(CommandError, match="The sandbox did not start"):
            call_command("checksandbox", provider="Unconfigured")

    def test_no_installed_provider_fails(self, monkeypatch):
        monkeypatch.setattr(settings, "SANDBOX_PROVIDERS", [])

        with pytest.raises(CommandError, match="No sandbox provider is installed"):
            call_command("checksandbox")
