from datetime import timedelta

from environ import Env

_env = Env()

SANDBOX_PROVIDERS: list[str] = _env.list("SANDBOX_PROVIDERS", default=[])
SANDBOX_TEMPLATES: list[str] = _env.list("SANDBOX_TEMPLATES", default=[])
SANDBOX_DEFAULT_TEMPLATE = "python-data"
SANDBOX_IDLE_TIMEOUT = timedelta(minutes=20)
SANDBOX_MAX_LIFETIME = timedelta(hours=24)
SANDBOX_DEFAULT_RESOURCES = {"memory_mb": 1024, "cpus": 1.0, "workspace_mb": 256, "command_timeout_seconds": 30}
SANDBOX_MAX_RESOURCES = {"memory_mb": 4096, "cpus": 4.0, "workspace_mb": 2048, "command_timeout_seconds": 600}

CELERY_IMPORTS = ["agent.sandbox.tasks"]
SANDBOX_CELERY_BEAT_SCHEDULE = {
    "destroy_idle_sandboxes": {"task": "agent.sandbox.tasks.destroy_idle_sandboxes", "schedule": timedelta(minutes=5)},
}
