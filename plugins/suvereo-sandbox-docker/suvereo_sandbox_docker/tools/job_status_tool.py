from pydantic import BaseModel, Field
from suvereo_agent_tools import BaseSandboxTool

from suvereo_sandbox_docker.sandbox import DockerSandbox
from suvereo_sandbox_docker.tools.sandbox_jobs import UNKNOWN_JOB_MESSAGE, SandboxJobs


class JobStatusToolInput(BaseModel):
    job_id: str = Field(description="Job id returned by start_job.")


class JobStatusTool(BaseSandboxTool):
    SANDBOX = DockerSandbox
    NAME = "job_status"
    DESCRIPTION = (
        "Show whether a background job started with start_job is running or finished, its exit code and the last "
        f"lines of its log. New or changed files in {DockerSandbox.OUTPUT_DIR} are sent to the user."
    )
    ARGS_SCHEMA = JobStatusToolInput
    RETURN_DIRECT = False
    CONFIGURATION_ARGS = None

    def run(self, job_id: str) -> str:
        if not SandboxJobs.is_valid_id(job_id):
            return UNKNOWN_JOB_MESSAGE.format(job_id=job_id)
        return self._run_in_sandbox(lambda sandbox: sandbox.exec(SandboxJobs.status_command(job_id)))
