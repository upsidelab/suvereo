import json
from typing import ClassVar, Literal

from pydantic import BaseModel
from suvereo_common.always_on_agent.event_types.turn_mode import TurnMode
from suvereo_common.response_validation import BaseResponseValidator

EventPriority = Literal["low", "normal", "high"]


class BaseAlwaysOnEventType:
    """Base class of event types, the kinds of events an always-on instance accepts.

    Subclass it in a plugin. A definition accepts an event type by listing the class in its
    ``ACCEPTED_EVENT_TYPES``; events of other types are rejected at ingest.

    ``PAYLOAD_SCHEMA`` is validated at ingest and invalid events are rejected. ``TURN_PROMPT`` is given to the
    model alongside the event. ``TURN_MODE`` decides how the turn runs. ``VALIDATORS`` are checked after the
    turn; a failed one is fed back to the agent and the turn retries.

    Minimal implementation::

        class OrderCreated(BaseAlwaysOnEventType):
            TYPE = "order.created"
            PAYLOAD_SCHEMA = OrderPayload
            TURN_MODE = TurnMode.SILENT
    """

    TYPE: ClassVar[str]
    PAYLOAD_SCHEMA: ClassVar[type[BaseModel]]
    DEFAULT_PRIORITY: ClassVar[EventPriority] = "normal"
    TURN_MODE: ClassVar[TurnMode] = TurnMode.SILENT
    TURN_PROMPT: ClassVar[str | None] = None
    VALIDATORS: ClassVar[list[type[BaseResponseValidator[dict]]]] = []

    @classmethod
    def render(cls, payload: dict) -> str:
        """The event as the message the model reads; override to word it differently."""
        body = f"Event of type '{cls.TYPE}':\n{json.dumps(payload, indent=2)}"
        return f"{cls.TURN_PROMPT}\n\n{body}" if cls.TURN_PROMPT else body
