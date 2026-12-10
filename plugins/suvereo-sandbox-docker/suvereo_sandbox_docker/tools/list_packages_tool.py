from pydantic import BaseModel
from suvereo_agent_tools import BaseSandboxTool

from suvereo_sandbox_docker.sandbox import DockerSandbox

LIST_PACKAGES_COMMAND = "python3 -m pip list --format=freeze --disable-pip-version-check"


class ListPackagesToolInput(BaseModel):
    pass


class ListPackagesTool(BaseSandboxTool):
    SANDBOX = DockerSandbox
    NAME = "list_packages"
    DESCRIPTION = (
        "List the Python packages installed in the sandbox, with their versions. Check it before relying on a "
        "library; there is no internet access, so other packages can't be installed."
    )
    ARGS_SCHEMA = ListPackagesToolInput
    RETURN_DIRECT = False
    CONFIGURATION_ARGS = None

    def run(self) -> str:
        return self._run_in_sandbox(lambda sandbox: sandbox.exec(LIST_PACKAGES_COMMAND))
