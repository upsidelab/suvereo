# Suvereo Agent Tools

This package includes shared tool implementations for building Suvereo agents.

## Sandbox tools

`run_python` and `run_shell` run code in the conversation's sandbox (`injector.sandbox`), with Python and shell state kept between calls. New or changed files in `/workspace/output` are attached to the conversation. Add both to an agent with `TOOLS = [..., *SANDBOX_TOOLS]`; the data set needs a sandbox provider. `SANDBOX_FULL_TOOLS` adds `read_file` and `write_file`, and `start_job`, `job_status` and `stop_job` for background work longer than the per-call time limit.

Tests: `cd server && poetry run pytest ../plugins/suvereo-agent-tools/tests`.
