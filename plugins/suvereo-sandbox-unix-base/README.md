# suvereo-sandbox-unix-base

What Suvereo's Unix sandbox providers share: the sandbox images with the `sandboxd` session daemon, `UnixSandbox`, which runs every sandbox call through `sandboxctl` in those images, and the `python-data` template.

A provider builds on it by implementing `BaseCommandRunner` (run a command in one sandbox through its API) and returning a `UnixSandbox` from `attach`. Add `suvereo_sandbox_unix_base.PYTHON_DATA_TEMPLATE` to `SANDBOX_TEMPLATES`.

The images are in `images/`; see `AGENTS.md`.
