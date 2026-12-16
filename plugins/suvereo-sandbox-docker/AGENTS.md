# suvereo-sandbox-docker

Runs sandboxes as locked-down Docker containers. The images, the sandbox class and the `python-data` template come from `suvereo-sandbox-unix-base`.

## Package (`suvereo_sandbox_docker/`)

- `DockerSandboxProvider` (`NAME = "Docker"`) — creates, checks and destroys containers through the Docker API (`docker.from_env()`, so `DOCKER_HOST` and its TLS settings). Containers have no network, a read-only root, tmpfs `/workspace` and `/tmp`, no capabilities, memory (the resources config's memory plus the workspace and `/tmp`, since tmpfs counts as memory), CPU and file-size limits from the resolved resources config, and fixed limits of 128 processes and 1024 open files. `SANDBOX_DOCKER_RUNTIME=runsc` runs them under gVisor. `attach` returns a `UnixSandbox` over `ContainerExec`.
- `ContainerExec` — the `BaseCommandRunner` for Docker: runs a command over a Docker exec, with input framed on stdin.
- `tools/` — the provider's `TOOLS`, which the agent builder adds to every agent whose data set uses this provider: `run_python`, `run_shell`, `list_packages`, `read_file`, `write_file`, `start_job`, `job_status`, `stop_job`. `run_python` and `run_shell` are the shared `RunPythonTool` and `RunShellTool` from `suvereo-agent-tools`, listed as they are; the others live here, built on its `BaseSandboxTool`, which runs one call at a time per conversation and attaches new or changed files in the output folder. `SANDBOX = UnixSandbox` on the provider; tool descriptions are built from its folder layout, and the installed libraries come from `list_packages`.

## Tests

From the server's environment, with this plugin and `suvereo-sandbox-unix-base` installed (`poetry run pip install -e ../plugins/suvereo-sandbox-unix-base -e ../plugins/suvereo-sandbox-docker`):

- provider: `cd server && poetry run pytest ../plugins/suvereo-sandbox-docker/tests` — the provider tests need Docker and build the images from `suvereo-sandbox-unix-base` first; the tool tests (`test_sandbox_*tools.py`) run against a mock sandbox.
