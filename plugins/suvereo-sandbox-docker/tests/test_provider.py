import pytest
from conftest import LABELS, resources_config
from suvereo_common.sandbox import FileInfo, SandboxError, SandboxUnavailable
from suvereo_sandbox_docker import DockerSandboxProvider
from suvereo_sandbox_docker.container_exec import ContainerExec
from suvereo_sandbox_unix_base import sandbox as sandbox_module
from suvereo_sandbox_unix_base.sandbox import EXEC_OUTPUT_LIMIT_BYTES


class TestLifecycle:
    def test_providers_share_one_docker_client(self):
        assert DockerSandboxProvider()._client is DockerSandboxProvider()._client

    def test_a_created_sandbox_is_alive_until_destroyed(self, provider):
        sandbox_ref = provider.create(resources_config(), LABELS)

        assert provider.is_alive(sandbox_ref)
        provider.destroy(sandbox_ref)
        assert not provider.is_alive(sandbox_ref)
        provider.destroy(sandbox_ref)

    def test_a_sandbox_whose_daemon_died_is_not_alive(self, provider, sandbox_ref):
        provider.attach(sandbox_ref).exec("kill 1")

        assert not provider.is_alive(sandbox_ref)

    def test_calls_on_a_destroyed_sandbox_raise_sandbox_unavailable(self, provider, sandbox_ref):
        sandbox = provider.attach(sandbox_ref)
        provider.destroy(sandbox_ref)

        with pytest.raises(SandboxUnavailable):
            sandbox.shell("ls")


class TestSessions:
    def test_shell_state_carries_over_between_attaches(self, provider, sandbox_ref):
        provider.attach(sandbox_ref).shell("mkdir -p data && cd data && export NAME=sandbox")

        result = provider.attach(sandbox_ref).shell("pwd; echo $NAME")

        assert result.stdout == "/workspace/data\nsandbox\n"

    def test_python_state_carries_over(self, provider, sandbox_ref):
        provider.attach(sandbox_ref).python("total = 40")

        assert provider.attach(sandbox_ref).python("total + 2").stdout == "42\n"

    def test_the_timeout_is_capped_at_the_sandboxs_limit(self, provider, sandbox_ref):
        result = provider.attach(sandbox_ref).shell("sleep 30", timeout=600)

        assert (result.timed_out, result.state_reset, result.exit_code) == (True, False, 130)

    def test_exec_runs_a_one_off_process(self, provider, sandbox_ref):
        sandbox = provider.attach(sandbox_ref)

        assert sandbox.exec("pwd", cwd="/tmp").stdout == "/tmp\n"
        assert sandbox.exec("sleep 30", timeout=1).timed_out
        assert not sandbox.exec("exit 124").timed_out

    def test_exec_output_is_cut_at_the_limit(self, provider, sandbox_ref):
        stdout = provider.attach(sandbox_ref).exec("yes | head -c 3000000").stdout

        assert stdout.endswith("\n[output truncated]")
        assert len(stdout) == EXEC_OUTPUT_LIMIT_BYTES + len("\n[output truncated]")

    def test_exec_reports_a_timeout_when_the_command_ignores_sigterm(self, provider, sandbox_ref):
        assert provider.attach(sandbox_ref).exec("trap '' TERM; sleep 30", timeout=1).timed_out

    @pytest.mark.parametrize("timeout", [0, -1])
    def test_a_timeout_that_is_not_positive_is_rejected(self, provider, sandbox_ref, timeout):
        with pytest.raises(SandboxError, match="positive"):
            provider.attach(sandbox_ref).shell("ls", timeout=timeout)

    def test_a_hung_exec_gives_up_at_its_deadline(self, client, sandbox_ref):
        with pytest.raises(TimeoutError):
            ContainerExec(client, sandbox_ref).run(["sleep", "30"], timeout=1, max_output_bytes=1000)


class TestFiles:
    def test_files_round_trip(self, provider, sandbox_ref):
        sandbox = provider.attach(sandbox_ref)
        content = bytes(range(256)) * 1000

        sandbox.put_file("/workspace/output/data.bin", content)

        assert sandbox.get_file("/workspace/output/data.bin") == content
        assert sandbox.python("len(open('output/data.bin', 'rb').read())").stdout == "256000\n"

    def test_list_files_gives_sizes_and_hashes(self, provider, sandbox_ref):
        sandbox = provider.attach(sandbox_ref)
        sandbox.put_file("/workspace/output/a.txt", b"abc")

        assert sandbox.list_files("/workspace/output") == [
            FileInfo(
                path="/workspace/output/a.txt",
                size=3,
                sha256="ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
            )
        ]

    def test_files_over_the_size_limit_are_refused(self, provider, sandbox_ref, monkeypatch):
        monkeypatch.setattr(sandbox_module, "FILE_SIZE_LIMIT_BYTES", 1000)
        sandbox = provider.attach(sandbox_ref)
        sandbox.put_file("/workspace/big.bin", bytes(2000))

        with pytest.raises(SandboxError, match="larger than"):
            sandbox.get_file("/workspace/big.bin")

    def test_listing_a_missing_directory_raises_a_sandbox_error(self, provider, sandbox_ref):
        with pytest.raises(SandboxError, match="No such directory"):
            provider.attach(sandbox_ref).list_files("/workspace/ouput")

    def test_getting_a_missing_file_raises_a_sandbox_error(self, provider, sandbox_ref):
        with pytest.raises(SandboxError, match="No such file"):
            provider.attach(sandbox_ref).get_file("/workspace/missing.txt")


class TestLockdown:
    def test_there_is_no_network(self, provider, sandbox_ref):
        result = provider.attach(sandbox_ref).python("import socket\nsocket.create_connection(('1.1.1.1', 80), 2)")

        assert "Network is unreachable" in result.stderr

    def test_only_the_workspace_and_tmp_are_writable(self, provider, sandbox_ref):
        sandbox = provider.attach(sandbox_ref)

        assert sandbox.shell("touch /etc/x").exit_code != 0
        assert sandbox.shell("touch /workspace/x /tmp/x").exit_code == 0

    def test_code_runs_as_an_unprivileged_user(self, provider, sandbox_ref):
        assert provider.attach(sandbox_ref).shell("id -u; grep CapEff /proc/self/status").stdout == (
            "1000\nCapEff:\t0000000000000000\n"
        )

    def test_the_memory_limit_ends_the_session(self, provider, sandbox_ref):
        result = provider.attach(sandbox_ref).python("data = bytearray(512 * 1024 * 1024)")

        assert result.state_reset
        assert provider.is_alive(sandbox_ref)

    def test_limits_follow_the_resources_config(self, client, sandbox_ref):
        host_config = client.containers.get(sandbox_ref).attrs["HostConfig"]

        assert (host_config["Memory"], host_config["NanoCpus"], host_config["PidsLimit"]) == (
            (256 + 32 + 64) * 1024 * 1024,
            500_000_000,
            128,
        )
        assert client.containers.get(sandbox_ref).attrs["Config"]["User"] == "1000:1000"
        assert (host_config["NetworkMode"], host_config["ReadonlyRootfs"], host_config["CapDrop"]) == (
            "none",
            True,
            ["ALL"],
        )


class TestPythonDataTemplate:
    def test_the_data_libraries_are_installed(self, provider, python_data_image):
        sandbox_ref = provider.create(resources_config(python_data_image, command_timeout_seconds=60), LABELS)
        try:
            result = provider.attach(sandbox_ref).python(
                "import pandas as pd\npd.DataFrame({'a': [1, 2]}).to_excel('out.xlsx')\nimport os\nos.path.exists('out.xlsx')"
            )
        finally:
            provider.destroy(sandbox_ref)

        assert result.stdout == "True\n"
