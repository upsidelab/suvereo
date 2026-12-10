from pydantic import BaseModel, Field
from suvereo_agent_tools import BaseSandboxTool

from suvereo_sandbox_docker.sandbox import DockerSandbox
from suvereo_sandbox_docker.tools.sandbox_jobs import SandboxJobs


class StartJobToolInput(BaseModel):
    command: str = Field(
        description=f"Bash command to run in the background, e.g. python {DockerSandbox.WORKSPACE}/train.py."
    )


class StartJobTool(BaseSandboxTool):
    SANDBOX = DockerSandbox
    NAME = "start_job"
    DESCRIPTION = (
        "Start a bash command in the background in the sandbox, for work that takes longer than the time limit of "
        "run_shell and run_python. Returns a job id right away; check the job with job_status and stop it with "
        f"stop_job. The command runs in {DockerSandbox.WORKSPACE} in a new shell, without the variables of run_shell; its output "
        "goes to a log that job_status shows. Jobs end when the sandbox restarts."
    )
    ARGS_SCHEMA = StartJobToolInput
    RETURN_DIRECT = False
    CONFIGURATION_ARGS = None

    def run(self, command: str) -> str:
        start_command = SandboxJobs.start_command(SandboxJobs.new_id(), command)
        return self._run_in_sandbox(lambda sandbox: sandbox.exec(start_command))
