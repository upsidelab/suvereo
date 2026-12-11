# suvereo-sandbox-docker

Runs sandboxes as locked-down Docker containers.

## Package (`suvereo_sandbox_docker/`)

- `DockerSandboxProvider` (`NAME = "Docker"`) — creates, checks and destroys containers through the Docker API (`docker.from_env()`, so `DOCKER_HOST` and its TLS settings). Containers have no network, a read-only root, tmpfs `/workspace` and `/tmp`, no capabilities, memory (the resources config's memory plus the workspace and `/tmp`, since tmpfs counts as memory), CPU and file-size limits from the resolved resources config, and fixed limits of 128 processes and 1024 open files. `SANDBOX_DOCKER_RUNTIME=runsc` runs them under gVisor.
- `DockerSandbox` — runs `shell`, `python` and the file calls as `sandboxctl` over a Docker exec, with input framed on stdin; `exec` runs the command directly under `timeout`, with its output cut at 1 MB. `get_file` refuses files over 100 MB.
- `PYTHON_DATA_TEMPLATE` — the `python-data` template (`suvereo/sandbox-python`).
- `tools/` — the provider's `TOOLS`, which the agent builder adds to every agent whose data set uses this provider: `run_python`, `run_shell`, `list_packages`, `read_file`, `write_file`, `start_job`, `job_status`, `stop_job`. `run_python` and `run_shell` are the shared `RunPythonTool` and `RunShellTool` from `suvereo-agent-tools`, listed as they are; the others live here, built on its `BaseSandboxTool`, which runs one call at a time per conversation and attaches new or changed files in the output folder. `SANDBOX = DockerSandbox` on the provider; its `WORKSPACE`, `OUTPUT_DIR` and `STATE_DIR` are the folder layout of these images, tool descriptions are built from them, and the installed libraries come from `list_packages`. `sandboxctl` recreates the output folder on every call (`OUTPUT_DIR` in `sandboxd/settings.py` must match `DockerSandbox.OUTPUT_DIR`), so deleting it doesn't break later calls.

## Images (`images/`)

- `base/` — `suvereo/sandbox-base`: bash, Python and `sandboxd`, the container's entrypoint. `sandboxd` keeps one persistent bash and one persistent Python session and listens on the Unix socket `/tmp/sandboxd.sock`. A timeout sends Ctrl-C; a call that doesn't stop within 5 s restarts the session.
- `python/` — `suvereo/sandbox-python`: the base plus pandas, numpy, matplotlib, openpyxl, python-docx and pypdf.

`sandboxctl` is the client inside the container. Input comes on stdin as `<length>\n<bytes>`, so it needs no end-of-input:

- `shell|python --timeout N` — runs the input in a session and prints the result as JSON (`exit_code`, `stdout`, `stderr`, `timed_out`, `state_reset`)
- `put PATH`, `get PATH`, `list [PATH]` — write a file, print a file, list files with sizes and SHA-256 hashes
- `ping` — succeeds when sandboxd answers

Build: `images/build.sh`. `SANDBOX_BASE_IMAGE` and `SANDBOX_PYTHON_IMAGE` change the image names; the base name is passed to the Python image as its `BASE_IMAGE`.
In the development compose, the `sandbox-images` service builds both into the `sandbox-docker` host on `up`.

## Tests

From the server's environment, with this plugin installed (`poetry run pip install -e ../plugins/suvereo-sandbox-docker`):

- `sandboxd`: `cd server && poetry run pytest ../plugins/suvereo-sandbox-docker/images/base/tests`
- provider: `cd server && poetry run pytest ../plugins/suvereo-sandbox-docker/tests` — the provider tests need Docker and build the images first; the tool tests (`test_sandbox_*tools.py`) run against a mock sandbox.
