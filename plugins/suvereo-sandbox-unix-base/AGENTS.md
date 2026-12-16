# suvereo-sandbox-unix-base

The shared base of the Unix sandbox providers (`suvereo-sandbox-docker`): the images and the sandbox class that talks to them. A provider adds only how sandboxes are created and how a command reaches one.

## Package (`suvereo_sandbox_unix_base/`)

- `BaseCommandRunner` — what a provider implements: `run` a command in one sandbox with a timeout, an output cap, stdin framed as `<length>\n<bytes>` and a working directory, returning the exit code, stdout and stderr; `ERRORS` lists the provider's errors that mean the sandbox is unreachable.
- `UnixSandbox` — runs `shell`, `python` and the file calls as `sandboxctl` through the runner; `exec` runs the command directly under `timeout`, with its output cut at 1 MB. `get_file` refuses files over 100 MB. The runner's `ERRORS` and `OSError` become `SandboxUnavailable`. Its `WORKSPACE`, `INPUT_DIR`, `OUTPUT_DIR` and `STATE_DIR` are the folder layout of these images; a provider sets `SANDBOX = UnixSandbox`.
- `PYTHON_DATA_TEMPLATE` — the `python-data` template (`suvereo/sandbox-python`).

## Images (`images/`)

- `base/` — `suvereo/sandbox-base`: bash, Python and `sandboxd`, the container's entrypoint. `sandboxd` keeps one persistent bash and one persistent Python session and listens on the Unix socket `/tmp/sandboxd.sock`. A timeout sends Ctrl-C; a call that doesn't stop within 5 s restarts the session.
- `python/` — `suvereo/sandbox-python`: the base plus pandas, numpy, matplotlib, openpyxl, python-docx and pypdf.

`sandboxctl` is the client inside the container. Input comes on stdin as `<length>\n<bytes>`, so it needs no end-of-input:

- `shell|python --timeout N` — runs the input in a session and prints the result as JSON (`exit_code`, `stdout`, `stderr`, `timed_out`, `state_reset`)
- `put PATH`, `get PATH`, `list [PATH]` — write a file, print a file, list files with sizes and SHA-256 hashes
- `ping` — succeeds when sandboxd answers

`sandboxctl` recreates the output folder on every call; `OUTPUT_DIR` in `sandboxd/settings.py` must match `UnixSandbox.OUTPUT_DIR`.

Build: `images/build.sh`. `SANDBOX_BASE_IMAGE` and `SANDBOX_PYTHON_IMAGE` change the image names; the base name is passed to the Python image as its `BASE_IMAGE`.
In the development compose, the `sandbox-images` service builds both into the `sandbox-docker` host on `up`.

## Tests

`sandboxd`: `cd server && poetry run pytest ../plugins/suvereo-sandbox-unix-base/images/base/tests`. `UnixSandbox` is tested against real containers in `suvereo-sandbox-docker`'s provider tests.
