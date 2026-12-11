# Imported with no usage so that Celery autodiscovery registers the tasks.
from agent.agentic_execution.tasks import run_agentic_execution_task  # noqa: F401
from agent.always_on_agent.tasks import process_inbox_queue_task  # noqa: F401
