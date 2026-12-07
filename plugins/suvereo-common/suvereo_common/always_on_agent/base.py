from typing import TYPE_CHECKING, ClassVar

from pydantic import ValidationError
from suvereo_common.always_on_agent.conversation import AlwaysOnConversationInterface
from suvereo_common.always_on_agent.errors import (
    EventTypeNotAcceptedError,
    InvalidEventPayloadError,
    TurnValidationError,
)
from suvereo_common.always_on_agent.event_types.base import BaseAlwaysOnEventType
from suvereo_common.always_on_agent.event_types.turn_mode import TurnMode
from suvereo_common.response_validation import find_first_failure

if TYPE_CHECKING:
    from suvereo_common.config import ToolConfig


class BaseAlwaysOnAgentDefinition:
    """Base class of always-on definitions.

    An always-on definition lets an ordinary agent run as a long-lived instance woken by events. Subclass it
    in an agent plugin and register the subclass in ``settings.AVAILABLE_ALWAYS_ON_AGENT_DEFINITIONS``. The agent
    itself stays a regular agent; the definition only declares how it is run as an instance.

    ``SYSTEM_PROMPT`` replaces the agent's prompt and ``TOOLS`` replaces its tools for the instance's turns;
    ``None`` keeps the agent's own. The settings of every tool an instance runs are
    stored on its agent, keyed by tool ``NAME``.

    The definition also owns what happens to an event. ``validate_event`` checks it at ingest, and
    ``handle_event`` runs its turn and retries it while the event type's validators fail, up to ``MAX_RETRIES``
    times.

    Minimal implementation::

        class MyAlwaysOnAgent(BaseAlwaysOnAgentDefinition):
            ALWAYS_ON_AGENT_KEY = "my-always-on"
            AGENT_KEY = "my-agent-plugin-key"
            NAME = "My always-on agent"
            ACCEPTED_EVENT_TYPES = [OrderCreated, UserMessageEventType]
    """

    ALWAYS_ON_AGENT_KEY: ClassVar[str]
    AGENT_KEY: ClassVar[str]
    NAME: ClassVar[str]
    DESCRIPTION: ClassVar[str | None] = None
    ACCEPTED_EVENT_TYPES: ClassVar[list[type[BaseAlwaysOnEventType]]] = []
    SYSTEM_PROMPT: ClassVar[str | None] = None
    TOOLS: ClassVar[list["ToolConfig"] | None] = None
    MAX_RETRIES: ClassVar[int] = 2
    RETRY_FEEDBACK: ClassVar[str] = "The previous response was invalid. Please try again."

    @classmethod
    def get_event_type(cls, event_type: str) -> type[BaseAlwaysOnEventType] | None:
        """The accepted event type with this ``TYPE``, or ``None`` when the definition does not accept it."""
        return next((accepted for accepted in cls.ACCEPTED_EVENT_TYPES if event_type == accepted.TYPE), None)

    @classmethod
    def validate_event(cls, event_type: str, payload: dict) -> dict:
        """Check that the definition accepts the event and that its payload matches the event type's schema.

        Args:
            event_type: The ``TYPE`` of the event.
            payload: The payload as received.

        Returns:
            The payload as the event type's ``PAYLOAD_SCHEMA`` parses it, with defaults filled in.

        Raises:
            EventTypeNotAcceptedError: The definition does not list this event type.
            InvalidEventPayloadError: The payload does not match the schema.
        """
        accepted = cls.get_event_type(event_type)
        if accepted is None:
            raise EventTypeNotAcceptedError(event_type)
        try:
            return accepted.PAYLOAD_SCHEMA.model_validate(payload).model_dump(mode="json")
        except ValidationError as error:
            raise InvalidEventPayloadError(error.errors(include_url=False, include_context=False)) from error

    def handle_event(self, event_type: str, payload: dict, conversation: AlwaysOnConversationInterface) -> str:
        """Run the turn of an event and return the agent's final response.

        The event type decides how the turn runs: ``TURN_MODE`` and ``TURN_PROMPT`` shape the message and whether
        the reply is streamed. After each attempt its ``VALIDATORS`` run in order. A failure with feedback is sent
        back to the agent and the turn retries, up to ``MAX_RETRIES`` times; the scratchpad is kept across retries.

        Args:
            event_type: The ``TYPE`` of the event.
            payload: The validated payload of the event.
            conversation: Conversation handle of the instance.

        Returns:
            The agent's response to the attempt the validators accepted.

        Raises:
            EventTypeNotAcceptedError: The definition does not list this event type.
            TurnValidationError: A validator failed without allowing a retry, or the retries ran out.
        """
        accepted = self.get_event_type(event_type)
        if accepted is None:
            raise EventTypeNotAcceptedError(event_type)
        message = accepted.render(payload)
        streaming = accepted.TURN_MODE is TurnMode.CONVERSATIONAL
        for _ in range(self.MAX_RETRIES + 1):
            response = conversation.ask(message, streaming)
            failure = find_first_failure(accepted.VALIDATORS, response, payload, conversation.tool_scratchpad)
            if failure is None:
                return response
            if not failure.retry_needed:
                raise TurnValidationError(failure.feedback)
            message = failure.feedback or self.RETRY_FEEDBACK
        raise TurnValidationError(f"Validation still failing after {self.MAX_RETRIES} retries: {message}")
