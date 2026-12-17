from django.contrib.auth.base_user import AbstractBaseUser
from django.db import transaction
from suvereo_common.always_on_agent import BaseAlwaysOnAgentDefinition

from agent.always_on_agent.inbox_queue import InboxQueue
from agent.always_on_agent.registry import AlwaysOnAgentDefinitionRegistry
from agent.models import (
    Agent,
    AlwaysOnAgentEvent,
    AlwaysOnAgentInstance,
    AlwaysOnAgentInstanceOwner,
    Conversation,
)


class UnknownAlwaysOnAgentError(Exception):
    pass


class AlwaysOnAgentMismatchError(Exception):
    pass


class InstanceNotRunningError(Exception):
    pass


class AlwaysOnAgentService:
    def get_definitions(self, agent: Agent) -> list[dict]:
        return [
            {
                "key": definition.ALWAYS_ON_AGENT_KEY,
                "name": definition.NAME,
                "description": definition.DESCRIPTION,
                "event_types": self._describe_event_types(definition),
            }
            for definition in AlwaysOnAgentDefinitionRegistry().get_by_agent_type(agent.agent_type)
        ]

    def get_event_types(self, instance: AlwaysOnAgentInstance) -> list[dict]:
        try:
            definition = AlwaysOnAgentDefinitionRegistry().get_by_key(instance.always_on_agent_key)
        except KeyError:
            return []
        return self._describe_event_types(definition)

    @staticmethod
    def get_accepted_event_types(instance: AlwaysOnAgentInstance) -> list[str]:
        try:
            definition = AlwaysOnAgentDefinitionRegistry().get_by_key(instance.always_on_agent_key)
        except KeyError:
            return []
        return [event_type.TYPE for event_type in definition.ACCEPTED_EVENT_TYPES]

    @staticmethod
    def _describe_event_types(definition: type[BaseAlwaysOnAgentDefinition]) -> list[dict]:
        return [
            {
                "type": event_type.TYPE,
                "input_schema": event_type.INPUT_TYPE.model_json_schema(),
                "default_priority": event_type.DEFAULT_PRIORITY,
            }
            for event_type in definition.ACCEPTED_EVENT_TYPES
        ]

    def start_instance(
        self, agent: Agent, creator: AbstractBaseUser, always_on_agent_key: str
    ) -> AlwaysOnAgentInstance:
        try:
            definition = AlwaysOnAgentDefinitionRegistry().get_by_key(always_on_agent_key)
        except KeyError as error:
            raise UnknownAlwaysOnAgentError(always_on_agent_key) from error
        if agent.agent_type != definition.AGENT_KEY:
            raise AlwaysOnAgentMismatchError(always_on_agent_key)
        conversation = Conversation.objects.create(user=creator, data_set=agent.dataset, agent=agent)
        instance = AlwaysOnAgentInstance.objects.create(
            agent=agent,
            always_on_agent_key=definition.ALWAYS_ON_AGENT_KEY,
            conversation=conversation,
            created_by_user=creator,
        )
        AlwaysOnAgentInstanceOwner.objects.create(instance=instance, user=creator, added_by=creator)
        return instance

    def post_event(
        self,
        instance: AlwaysOnAgentInstance,
        event_type: str,
        input: dict,
        priority: int | None = None,
        pushed_by: AbstractBaseUser | None = None,
    ) -> AlwaysOnAgentEvent:
        if instance.status == AlwaysOnAgentInstance.Status.TERMINATED:
            raise InstanceNotRunningError
        try:
            definition = AlwaysOnAgentDefinitionRegistry().get_by_key(instance.always_on_agent_key)
        except KeyError as error:
            raise UnknownAlwaysOnAgentError(instance.always_on_agent_key) from error
        input = definition.validate_event(event_type, input)
        if priority is None:
            priority = AlwaysOnAgentEvent.Priority[definition.get_event_type(event_type).DEFAULT_PRIORITY.upper()].value
        return InboxQueue(instance).push(event_type, input, priority, pushed_by)

    def resume(self, instance: AlwaysOnAgentInstance) -> None:
        instance.resume()
        transaction.on_commit(InboxQueue(instance).wake_if_pending)
