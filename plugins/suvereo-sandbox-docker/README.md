# suvereo-sandbox-docker

Runs Suvereo sandboxes as locked-down Docker containers: no network, read-only root, a size-capped tmpfs `/workspace`, no capabilities, memory and CPU limits from the data set, and a fixed process limit.

Add `suvereo_sandbox_docker.DockerSandboxProvider` to `SANDBOX_PROVIDERS` and `suvereo_sandbox_unix_base.PYTHON_DATA_TEMPLATE` to `SANDBOX_TEMPLATES`. The provider connects through the standard Docker environment (`DOCKER_HOST`, `DOCKER_TLS_VERIFY`, `DOCKER_CERT_PATH`). Set `SANDBOX_DOCKER_RUNTIME=runsc` to run sandboxes under gVisor on hosts that have it.

Agents whose data set uses this provider get its sandbox tools automatically: `run_python` and `run_shell` (persistent Python and bash sessions), `list_packages` (the installed Python packages), `read_file`, `write_file`, and `start_job`, `job_status` and `stop_job` for background work longer than the per-call time limit. New or changed files in `/workspace/output` are attached to the conversation.

The images and the sandbox class come from `suvereo-sandbox-unix-base`.
