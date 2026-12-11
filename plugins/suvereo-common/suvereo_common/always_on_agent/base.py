from typing import TYPE_CHECKING, ClassVar

if TYPE_CHECKING:
    from suvereo_common.config import ToolConfig


class BaseAlwaysOnAgentDefinition:
    """Base class of always-on definitions.

    An always-on definition lets an ordinary agent run as a long-lived instance woken by events. Subclass it
    in an agent plugin and register the subclass in ``settings.AVAILABLE_ALWAYS_ON_AGENT_DEFINITIONS``. The agent
    itself stays a regular agent; the definition only declares how it is run as an instance.

    ``SYSTEM_PROMPT`` replaces the agent's prompt and ``TOOLS`` replaces its tools for the instance's turns;
    ``None`` keeps the agent's own. The settings of every tool an instance runs are stored on its agent,
    keyed by tool ``NAME``.

    Minimal implementation::

        class MyAlwaysOnAgent(BaseAlwaysOnAgentDefinition):
            ALWAYS_ON_AGENT_KEY = "my-always-on"
            AGENT_KEY = "my-agent-plugin-key"
            NAME = "My always-on agent"
            ACCEPTED_EVENT_TYPES = ["order.created"]
    """

    ALWAYS_ON_AGENT_KEY: ClassVar[str]
    AGENT_KEY: ClassVar[str]
    NAME: ClassVar[str]
    DESCRIPTION: ClassVar[str | None] = None
    ACCEPTED_EVENT_TYPES: ClassVar[list[str]] = []
    SYSTEM_PROMPT: ClassVar[str | None] = None
    TOOLS: ClassVar[list["ToolConfig"] | None] = None
