# suvereo-sandbox-docker

Runs Suvereo sandboxes as locked-down Docker containers: no network, read-only root, a size-capped tmpfs `/workspace`, no capabilities, memory and CPU limits from the data set, and a fixed process limit.

Add `suvereo_sandbox_docker.DockerSandboxProvider` to `SANDBOX_PROVIDERS` and `suvereo_sandbox_docker.PYTHON_DATA_TEMPLATE` to `SANDBOX_TEMPLATES`. The provider connects through the standard Docker environment (`DOCKER_HOST`, `DOCKER_TLS_VERIFY`, `DOCKER_CERT_PATH`). Set `SANDBOX_DOCKER_RUNTIME=runsc` to run sandboxes under gVisor on hosts that have it.

The images are in `images/`; see `AGENTS.md`.
