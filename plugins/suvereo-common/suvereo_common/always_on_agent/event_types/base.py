import json
from typing import ClassVar, Literal

from pydantic import BaseModel
from suvereo_common.response_validation import BaseResponseValidator

EventPriority = Literal["low", "normal", "high"]


class BaseAlwaysOnEventType:
    """Base class of event types, the kinds of events an always-on instance accepts.

    Subclass it in a plugin. A definition accepts an event type by listing the class in its
    ``ACCEPTED_EVENT_TYPES``; events of other types are rejected at ingest.

    ``INPUT_TYPE`` is validated at ingest and invalid events are rejected. ``VALIDATORS`` are checked after the turn; a failed one is fed back to the agent and the turn retries.

    Minimal implementation::

        class OrderCreated(BaseAlwaysOnEventType):
            TYPE = "order.created"
            INPUT_TYPE = OrderInput
    """

    TYPE: ClassVar[str]
    INPUT_TYPE: ClassVar[type[BaseModel]]
    DEFAULT_PRIORITY: ClassVar[EventPriority] = "normal"
    VALIDATORS: ClassVar[list[type[BaseResponseValidator[dict]]]] = []

    @classmethod
    def event_prompt(cls, input: dict) -> str:
        """The event as the text the model reads; override to word it differently.
        """
        return f"Event of type '{cls.TYPE}':\n{json.dumps(input, indent=2)}"
