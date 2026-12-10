from suvereo_agent_tools import BaseRunShellTool

from suvereo_sandbox_docker.sandbox import DockerSandbox


class RunShellTool(BaseRunShellTool):
    SANDBOX = DockerSandbox
    DESCRIPTION = (
        "Run a bash command in the same sandbox as run_python, in a persistent shell: the working directory, "
        "environment variables and functions are kept between calls. There is no internet access. Background jobs "
        f"(cmd &) keep running; redirect their output to a file. Save files for the user to {DockerSandbox.OUTPUT_DIR}: "
        "new or changed files there are sent to the user. Each call has a time limit; a command that runs over is "
        "interrupted."
    )
