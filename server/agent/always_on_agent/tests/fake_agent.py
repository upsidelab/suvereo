from pydantic import BaseModel
from suvereo_common.always_on_agent import (
    BaseAlwaysOnAgentDefinition,
    BaseAlwaysOnEventType,
    TurnMode,
    UserMessageEventType,
)
from suvereo_common.response_validation import BaseResponseValidator, ValidatorFailureResponse, ValidatorSuccessResponse


class OrderPayload(BaseModel):
    order_id: int


class OrderHandledValidator(BaseResponseValidator[dict]):
    FEEDBACK = "You must call the `order_handled` tool before ending the turn."

    def validate(self, response, context, tool_scratchpad):
        if tool_scratchpad.read("order_handled") is not None:
            return ValidatorSuccessResponse()
        return ValidatorFailureResponse(feedback=self.FEEDBACK)


class OrderCreatedEventType(BaseAlwaysOnEventType):
    TYPE = "order.created"
    PAYLOAD_SCHEMA = OrderPayload
    TURN_MODE = TurnMode.SILENT
    TURN_PROMPT = "A new order arrived."
    VALIDATORS = [OrderHandledValidator]


class OtherHappenedEventType(BaseAlwaysOnEventType):
    TYPE = "other.happened"
    PAYLOAD_SCHEMA = BaseModel


class FakeAlwaysOnAgentDefinition(BaseAlwaysOnAgentDefinition):
    ALWAYS_ON_AGENT_KEY = "fake-always-on"
    AGENT_KEY = "fake_agent"
    NAME = "Fake always-on"
    TOOLS = []
    ACCEPTED_EVENT_TYPES = [OrderCreatedEventType, UserMessageEventType]


class OtherFakeAlwaysOnAgentDefinition(FakeAlwaysOnAgentDefinition):
    ALWAYS_ON_AGENT_KEY = "other-fake-always-on"
    ACCEPTED_EVENT_TYPES = [OtherHappenedEventType]
