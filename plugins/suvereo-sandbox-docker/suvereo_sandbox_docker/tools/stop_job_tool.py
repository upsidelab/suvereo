from pydantic import BaseModel, Field
from suvereo_agent_tools import BaseSandboxTool

from suvereo_sandbox_docker.sandbox import DockerSandbox
from suvereo_sandbox_docker.tools.sandbox_jobs import UNKNOWN_JOB_MESSAGE, SandboxJobs


class StopJobToolInput(BaseModel):
    job_id: str = Field(description="Job id returned by start_job.")


class StopJobTool(BaseSandboxTool):
    SANDBOX = DockerSandbox
    NAME = "stop_job"
    DESCRIPTION = "Stop a background job started with start_job, together with the processes it started."
    ARGS_SCHEMA = StopJobToolInput
    RETURN_DIRECT = False
    CONFIGURATION_ARGS = None

    def run(self, job_id: str) -> str:
        if not SandboxJobs.is_valid_id(job_id):
            return UNKNOWN_JOB_MESSAGE.format(job_id=job_id)
        return self._run_in_sandbox(lambda sandbox: sandbox.exec(SandboxJobs.stop_command(job_id)))
