from pydantic import BaseModel, Field
from suvereo_common.always_on_agent.event_types.base import BaseAlwaysOnEventType
from suvereo_common.always_on_agent.event_types.turn_mode import TurnMode
from suvereo_common.always_on_agent.validators import NonEmptyReplyValidator


class UserMessagePayload(BaseModel):
    """The text the owner wrote to the instance."""

    text: str = Field(min_length=1)


class UserMessageEventType(BaseAlwaysOnEventType):
    """The owner talking to the instance: a conversational turn with a streamed reply.

    Add it to a definition's ``ACCEPTED_EVENT_TYPES`` to let the owner chat with the instance.
    """

    TYPE = "user.message"
    PAYLOAD_SCHEMA = UserMessagePayload
    DEFAULT_PRIORITY = "high"
    TURN_MODE = TurnMode.CONVERSATIONAL
    VALIDATORS = [NonEmptyReplyValidator]

    @classmethod
    def render(cls, payload: dict) -> str:
        """The owner's text, unchanged."""
        return payload["text"].strip()
