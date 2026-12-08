from collections.abc import Callable
from typing import Any

from django.core.management.base import BaseCommand, CommandError, CommandParser
from suvereo_common.sandbox import BaseSandbox, ResolvedSandboxResourcesConfig, SandboxError

from agent.core.registries.sandboxes import SandboxProviderRegistry
from agent.sandbox.resources_config_resolver import SandboxResourcesConfigResolver

LABELS = {"suvereo.sandbox": "1", "suvereo.scope": "checksandbox"}
CHECK_FILE = "/workspace/checksandbox.txt"
ROOT_MOUNT_OPTIONS = 'awk \'$2 == "/" {split($4, options, ","); print options[1]}\' /proc/mounts'
NETWORK_PROBE = (
    "import socket\n"
    "try:\n"
    "    socket.create_connection(('1.1.1.1', 53), timeout=3)\n"
    "    print('connected')\n"
    "except OSError:\n"
    "    print('blocked')\n"
)


class Command(BaseCommand):
    help = (
        "Starts a test sandbox, checks that sessions keep state, files round-trip, timeouts interrupt commands and "
        "the sandbox has no network, a read-only root and a non-root user, then removes it; exits 1 on a failure."
    )

    def add_arguments(self, parser: CommandParser) -> None:
        parser.add_argument("--provider", help="provider name; defaults to the first one in SANDBOX_PROVIDERS")

    def handle(self, *args: Any, **options: Any) -> None:
        registry = SandboxProviderRegistry()
        name = options["provider"] or next(iter(registry.provider_names()), None)
        if name is None:
            raise CommandError("No sandbox provider is installed; add one to SANDBOX_PROVIDERS.")
        try:
            provider = registry.provider_instance_by_name(name)
            resources_config = SandboxResourcesConfigResolver().resolve()
            self.stdout.write(f"Starting a {name} sandbox: {self._describe(resources_config)}")
            sandbox_ref = provider.create(resources_config, LABELS)
        except Exception as e:
            raise CommandError(f"The sandbox did not start: {e}") from e
        try:
            sandbox = provider.attach(sandbox_ref)
            failed = [
                check_name
                for check_name, check in self._checks().items()
                if not self._run_check(check_name, check, sandbox)
            ]
        finally:
            provider.destroy(sandbox_ref)
        if failed:
            raise CommandError(f"Failed checks: {', '.join(failed)}.")
        self.stdout.write(self.style.SUCCESS("The sandbox works."))

    def _checks(self) -> dict[str, Callable[[BaseSandbox], bool]]:
        return {
            "Shell keeps state": self._shell_keeps_state,
            "Python keeps state": self._python_keeps_state,
            "Files round-trip": self._files_round_trip,
            "Timeouts interrupt commands": self._timeouts_interrupt_commands,
            "No network": self._has_no_network,
            "Read-only root": self._has_read_only_root,
            "Non-root user": self._runs_as_non_root,
        }

    def _run_check(self, name: str, check: Callable[[BaseSandbox], bool], sandbox: BaseSandbox) -> bool:
        try:
            passed, detail = check(sandbox), ""
        except SandboxError as e:
            passed, detail = False, f" ({e})"
        result = self.style.SUCCESS("OK") if passed else self.style.ERROR("FAILED")
        self.stdout.write(f"  {name}: {result}{detail}")
        return passed

    @staticmethod
    def _shell_keeps_state(sandbox: BaseSandbox) -> bool:
        sandbox.shell("cd /tmp && export SUVEREO_CHECK=1")
        return sandbox.shell('echo "$PWD $SUVEREO_CHECK"').stdout.strip() == "/tmp 1"

    @staticmethod
    def _python_keeps_state(sandbox: BaseSandbox) -> bool:
        sandbox.python("check_value = 41")
        return sandbox.python("print(check_value + 1)").stdout.strip() == "42"

    @staticmethod
    def _files_round_trip(sandbox: BaseSandbox) -> bool:
        sandbox.put_file(CHECK_FILE, b"suvereo")
        return sandbox.get_file(CHECK_FILE) == b"suvereo"

    @staticmethod
    def _timeouts_interrupt_commands(sandbox: BaseSandbox) -> bool:
        return sandbox.shell("sleep 10", timeout=1).timed_out and sandbox.shell("echo alive").stdout.strip() == "alive"

    @staticmethod
    def _has_no_network(sandbox: BaseSandbox) -> bool:
        return sandbox.python(NETWORK_PROBE).stdout.strip() == "blocked"

    @staticmethod
    def _has_read_only_root(sandbox: BaseSandbox) -> bool:
        return sandbox.shell(ROOT_MOUNT_OPTIONS).stdout.strip() == "ro"

    @staticmethod
    def _runs_as_non_root(sandbox: BaseSandbox) -> bool:
        return sandbox.shell("id -u").stdout.strip() not in ("", "0")

    @staticmethod
    def _describe(resources_config: ResolvedSandboxResourcesConfig) -> str:
        return (
            f"{resources_config.image}, {resources_config.memory_mb} MB memory, {resources_config.cpus} CPU, "
            f"{resources_config.workspace_mb} MB workspace, {resources_config.command_timeout_seconds} s per command"
        )
