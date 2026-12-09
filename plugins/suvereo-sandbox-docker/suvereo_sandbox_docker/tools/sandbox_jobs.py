import re
import shlex
import uuid

from suvereo_sandbox_docker.sandbox import DockerSandbox

JOBS_DIR = f"{DockerSandbox.STATE_DIR}/jobs"
JOB_ID_PATTERN = re.compile(r"[0-9a-f]{12}")
LOG_TAIL_LINES = 50
UNKNOWN_JOB_MESSAGE = "There is no job {job_id}; jobs end when the sandbox restarts."


class SandboxJobs:
    @staticmethod
    def new_id() -> str:
        return uuid.uuid4().hex[:12]

    @staticmethod
    def is_valid_id(job_id: str) -> bool:
        return JOB_ID_PATTERN.fullmatch(job_id) is not None

    @staticmethod
    def start_command(job_id: str, command: str) -> str:
        job = f"{JOBS_DIR}/{job_id}"
        run_and_record_exit_code = f"bash -c {shlex.quote(command)}; echo $? > {job}.exit"
        return (
            f"mkdir -p {JOBS_DIR}\n"
            f"setsid bash -c {shlex.quote(run_and_record_exit_code)} > {job}.log 2>&1 < /dev/null &\n"
            f"echo $! > {job}.pid\n"
            f'echo "$HOSTNAME" > {job}.host\n'
            f"echo 'Started job {job_id}.'"
        )

    @classmethod
    def status_command(cls, job_id: str) -> str:
        job = f"{JOBS_DIR}/{job_id}"
        return (
            f"{cls._fail_if_unknown(job_id)}\n"
            f"if {cls._in_this_sandbox(job)} && kill -0 $(cat {job}.pid) 2>/dev/null; then echo 'Running.'\n"
            f'elif [ -f {job}.exit ]; then echo "Finished with exit code $(cat {job}.exit)."\n'
            "else echo 'Stopped before finishing.'; fi\n"
            f"echo 'Last lines of the log:'\n"
            f"tail -n {LOG_TAIL_LINES} {job}.log"
        )

    @classmethod
    def stop_command(cls, job_id: str) -> str:
        job = f"{JOBS_DIR}/{job_id}"
        return (
            f"{cls._fail_if_unknown(job_id)}\n"
            f"if {cls._in_this_sandbox(job)} && kill -TERM -- -$(cat {job}.pid) 2>/dev/null; then\n"
            f"echo 'Stopped job {job_id}.'\n"
            f"else echo 'Job {job_id} had already ended.'; fi"
        )

    @staticmethod
    def _in_this_sandbox(job: str) -> str:
        return f'[ "$(cat {job}.host 2>/dev/null)" = "$HOSTNAME" ]'

    @staticmethod
    def _fail_if_unknown(job_id: str) -> str:
        message = shlex.quote(UNKNOWN_JOB_MESSAGE.format(job_id=job_id))
        return f"if [ ! -f {JOBS_DIR}/{job_id}.pid ]; then echo {message}; exit 1; fi"
