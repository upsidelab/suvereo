# suvereo-sandbox-docker

Runs sandboxes as locked-down Docker containers.

## Images (`images/`)

- `base/` — `suvereo/sandbox-base`: bash, Python and `sandboxd`, the container's entrypoint. `sandboxd` keeps one persistent bash and one persistent Python session and listens on the Unix socket `/tmp/sandboxd.sock`. `sandboxctl shell|python --timeout N` runs stdin in a session and prints the result as JSON (`exit_code`, `stdout`, `stderr`, `timed_out`, `state_reset`). A timeout sends Ctrl-C; a call that doesn't stop within 5 s restarts the session.
- `python/` — `suvereo/sandbox-python`: the base plus pandas, numpy, matplotlib, openpyxl, python-docx and pypdf.

Build: `docker build -t suvereo/sandbox-base images/base`, then `docker build -t suvereo/sandbox-python images/python`.

## Tests

`sandboxd` tests: `cd server && poetry run pytest ../plugins/suvereo-sandbox-docker/images/base/tests`.
