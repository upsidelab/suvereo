from suvereo_agent_tools import BaseRunPythonTool

from suvereo_sandbox_docker.sandbox import DockerSandbox


class RunPythonTool(BaseRunPythonTool):
    SANDBOX = DockerSandbox
    DESCRIPTION = (
        "Run Python 3 code in a persistent session in an isolated sandbox: variables and imports are kept between "
        "calls, like a notebook. Use it for calculations, data analysis, charts and file conversion. Call "
        "list_packages to see which libraries are installed; there is no internet access. Save files for the user to "
        f"{DockerSandbox.OUTPUT_DIR}: new or changed files there are sent to the user. Print what you need to see. "
        "Each call has a time limit."
    )
