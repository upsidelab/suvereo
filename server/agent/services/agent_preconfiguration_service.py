import logging

from suvereo_common.agents import BaseAgent
from utils.functions import get_model_descriptor_default_value_from_class

from agent.core.agents.configurable_tools import ConfigurableTools
from agent.core.registries.agents.agent_registry import AgentRegistry
from agent.models import Agent
from agent.serializers.configuration import AgentConfigSerializer, AgentSerializer
from catalog.models import DataSet

logger = logging.getLogger("AgentService")


class AgentPreconfigurationService:
    @staticmethod
    def ready_made_agent_names() -> list[str]:
        return [
            agent_class.NAME
            for agent_class in AgentPreconfigurationService._get_registry().get_plugin_classes()
            if AgentConfigSerializer(
                data=AgentPreconfigurationService.default_agent_configuration(agent_class),
                context={"agent_type": agent_class.AGENT_KEY},
            ).is_valid()
        ]

    @staticmethod
    def preconfigure_available_agents(data_set: DataSet):
        registry = AgentPreconfigurationService._get_registry()

        for agent_class in registry.get_plugin_classes():
            if Agent.all_objects.filter(dataset=data_set, agent_type=agent_class.AGENT_KEY).exists():
                continue

            data = {
                "name": agent_class.NAME,
                "description": "",
                "config": AgentPreconfigurationService.default_agent_configuration(agent_class),
                "dataset": data_set.pk,
                "agent_type": agent_class.AGENT_KEY,
            }
            agent_serializer = AgentSerializer(data=data)
            if not agent_serializer.is_valid():
                logger.warning(f"Cannot configure {agent_class.AGENT_KEY}, reason: {agent_serializer.errors}")
                continue

            agent_serializer.save()

    @staticmethod
    def _get_registry():
        return AgentRegistry()

    @staticmethod
    def default_agent_configuration(agent_class: type[BaseAgent]) -> dict:
        return {
            "agent_args": get_model_descriptor_default_value_from_class(agent_class, "AGENT_ARGS"),
            "prompt_input": get_model_descriptor_default_value_from_class(agent_class, "PROMPT_INPUT"),
            "tools": ConfigurableTools.defaults(agent_class),
        }
