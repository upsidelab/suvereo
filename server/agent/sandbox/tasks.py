from celery import shared_task

from agent.sandbox.services import SandboxService


@shared_task
def destroy_idle_sandboxes() -> None:
    SandboxService().release_expired()
