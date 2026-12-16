import shlex

from sandboxd.session import CallFiles, Session

# Ctrl-C and a failure under `set -e` return from the sourced call script with its exit code,
# so they end the call while the session shell and its state stay alive.
SESSION_SETUP = b"""set -E
trap '__sbx_abort=130; builtin set +e; return 130 2>/dev/null' INT
trap '__sbx_status=$?
if [ -n "${__sbx_abort:-}" ]; then return "$__sbx_abort" 2>/dev/null; fi
case $- in *e*) __sbx_abort=$__sbx_status; builtin set +e; return "$__sbx_status" 2>/dev/null;; esac' ERR
"""


class BashSession(Session):
    def _command(self) -> list[str]:
        return ["bash", "--noprofile", "--norc"]

    def _on_start(self) -> None:
        self._process.stdin.write(SESSION_SETUP)
        self._process.stdin.flush()

    def _request(self, files: CallFiles) -> str:
        script, out, err = (shlex.quote(path) for path in (files.script, files.out, files.err))
        run = f"__sbx_abort=; builtin source {script} > {out} 2> {err} < /dev/null"
        status = f'__sbx_status=$?; builtin echo "{self._token} ${{__sbx_abort:-$__sbx_status}}"'
        return f"{run}; {status}; builtin set +eu\n"
