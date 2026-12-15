from pydantic import BaseModel, Field
from suvereo_common.always_on_agent.event_types.base import BaseAlwaysOnEventType
from suvereo_common.always_on_agent.validators import NonEmptyReplyValidator


class UserMessageInput(BaseModel):
    """The text the owner wrote to the instance."""

    text: str = Field(min_length=1)


class UserMessageEventType(BaseAlwaysOnEventType):
    """The owner talking to the instance.

    Add it to a definition's ``ACCEPTED_EVENT_TYPES`` to let the owner chat with the instance through default Suvereo UI.
    """

    TYPE = "user.message"
    INPUT_TYPE = UserMessageInput
    DEFAULT_PRIORITY = "high"
    VALIDATORS = [NonEmptyReplyValidator]

    @classmethod
    def event_prompt(cls, input: dict) -> str:
        """The owner's text, unchanged."""
        return input["text"].strip()
