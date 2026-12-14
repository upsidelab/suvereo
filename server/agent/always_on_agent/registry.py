from django.conf import settings
from suvereo_common.always_on_agent import BaseAlwaysOnAgentDefinition

from utils.base_registry import BaseRegistry

USER_MESSAGE_TYPE = "user.message"


class InvalidUserMessageEventTypeError(Exception):
    pass


class AlwaysOnAgentDefinitionRegistry(BaseRegistry[BaseAlwaysOnAgentDefinition]):
    plugin_base = BaseAlwaysOnAgentDefinition

    def get_all(self) -> list[type[BaseAlwaysOnAgentDefinition]]:
        definitions = [self._get_plugin_class_by_path(path) for path in settings.AVAILABLE_ALWAYS_ON_AGENT_DEFINITIONS]
        for definition in definitions:
            self._check_user_message_contract(definition)
        return definitions

    @staticmethod
    def _check_user_message_contract(definition: type[BaseAlwaysOnAgentDefinition]) -> None:
        event_type = definition.get_event_type(USER_MESSAGE_TYPE)
        text_field = event_type.INPUT_TYPE.model_fields.get("text") if event_type else None
        if event_type and (text_field is None or text_field.annotation is not str):
            raise InvalidUserMessageEventTypeError(
                f"'{USER_MESSAGE_TYPE}' of {definition.ALWAYS_ON_AGENT_KEY} must accept an input with a 'text' string."
            )

    def get_by_key(self, key: str) -> type[BaseAlwaysOnAgentDefinition]:
        for cls in self.get_all():
            if key == cls.ALWAYS_ON_AGENT_KEY:
                return cls
        raise KeyError(f"No always-on definition registered with ALWAYS_ON_AGENT_KEY='{key}'.")

    def get_by_agent_type(self, agent_type: str) -> list[type[BaseAlwaysOnAgentDefinition]]:
        return [cls for cls in self.get_all() if agent_type == cls.AGENT_KEY]
