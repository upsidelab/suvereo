from celery import shared_task

from agent.always_on_agent.inbox_queue import InboxQueue
from agent.always_on_agent.time_limits import HARD_TIME_LIMIT_SECONDS, SOFT_TIME_LIMIT_SECONDS
from agent.always_on_agent.turn_runner import TurnRunner
from agent.models import AlwaysOnAgentInstance


@shared_task(max_retries=0, soft_time_limit=SOFT_TIME_LIMIT_SECONDS, time_limit=HARD_TIME_LIMIT_SECONDS)
def process_inbox_queue_task(instance_id: int) -> None:
    instance = AlwaysOnAgentInstance.objects.select_related("conversation__agent").get(pk=instance_id)
    InboxQueue(instance).process_next(TurnRunner().run)
