from django.contrib.auth.base_user import AbstractBaseUser
from suvereo_common.always_on_agent import EventTypeNotAcceptedError as EventTypeNotAcceptedError
from suvereo_common.always_on_agent import InvalidEventPayloadError as InvalidEventPayloadError

from agent.always_on_agent.inbox_queue import InboxQueue
from agent.always_on_agent.registry import AlwaysOnAgentDefinitionRegistry
from agent.models import Agent, AlwaysOnAgentEvent, AlwaysOnAgentInstance, Conversation


class UnknownAlwaysOnAgentError(Exception):
    pass


class AlwaysOnAgentMismatchError(Exception):
    pass


class InstanceNotRunningError(Exception):
    pass


class AlwaysOnAgentService:
    def start_instance(self, agent: Agent, owner: AbstractBaseUser, always_on_agent_key: str) -> AlwaysOnAgentInstance:
        try:
            definition = AlwaysOnAgentDefinitionRegistry().get_by_key(always_on_agent_key)
        except KeyError as error:
            raise UnknownAlwaysOnAgentError(always_on_agent_key) from error
        if agent.agent_type != definition.AGENT_KEY:
            raise AlwaysOnAgentMismatchError(always_on_agent_key)
        conversation = Conversation.objects.create(user=owner, data_set=agent.dataset, agent=agent)
        return AlwaysOnAgentInstance.objects.create(
            agent=agent, always_on_agent_key=definition.ALWAYS_ON_AGENT_KEY, conversation=conversation
        )

    def post_event(
        self,
        instance: AlwaysOnAgentInstance,
        event_type: str,
        payload: dict,
        priority: int | None = None,
    ) -> AlwaysOnAgentEvent:
        if instance.status == AlwaysOnAgentInstance.Status.STOPPED:
            raise InstanceNotRunningError
        definition = AlwaysOnAgentDefinitionRegistry().get_by_key(instance.always_on_agent_key)
        payload = definition.validate_event(event_type, payload)
        if priority is None:
            priority = AlwaysOnAgentEvent.Priority[definition.get_event_type(event_type).DEFAULT_PRIORITY.upper()].value
        return InboxQueue(instance).push(event_type, payload, priority)
