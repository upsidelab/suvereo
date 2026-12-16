from suvereo_common.sandbox import ExecResult

MAX_OUTPUT_CHARACTERS = 10_000
RESET_NOTICE = (
    "The sandbox session was restarted before this call, so shell and Python state "
    "(variables, imports, working directory) was reset."
)
WORKSPACE_CLEARED_NOTICE = (
    "The sandbox was restarted since the last run_python or run_shell call: files that were in the workspace before "
    "the restart were cleared, and shell and Python state (variables, imports, working directory) was reset."
)
TIMEOUT_NOTICE = "The call ran over its time limit and was interrupted."
SENT_FILES_NOTICE = "The chat already shows these files with a download button, so don't add links to them."


class ResultFormatter:
    def format(
        self,
        result: ExecResult,
        sent_files: list[str],
        send_errors: list[str],
        new_inputs: list[str],
        input_errors: list[str],
    ) -> str:
        sections = [
            (result.state_reset and not result.workspace_cleared, RESET_NOTICE),
            (result.workspace_cleared, WORKSPACE_CLEARED_NOTICE),
            (new_inputs, f"Files from the user copied into the sandbox: {', '.join(new_inputs)}"),
            (input_errors, f"Files from the user that couldn't be copied into the sandbox: {'; '.join(input_errors)}"),
            (result.timed_out, TIMEOUT_NOTICE),
            (True, f"Exit code: {result.exit_code}"),
            (result.stdout, f"stdout:\n{self._truncated(result.stdout)}"),
            (result.stderr, f"stderr:\n{self._truncated(result.stderr)}"),
            (sent_files, f"Files sent to the user: {', '.join(sent_files)}. {SENT_FILES_NOTICE}"),
            (send_errors, f"Problems sending files: {'; '.join(send_errors)}"),
        ]
        return "\n".join(text for shown, text in sections if shown)

    @staticmethod
    def _truncated(text: str) -> str:
        if len(text) <= MAX_OUTPUT_CHARACTERS:
            return text
        half = MAX_OUTPUT_CHARACTERS // 2
        return f"{text[:half]}\n[... {len(text) - MAX_OUTPUT_CHARACTERS} characters cut ...]\n{text[-half:]}"
