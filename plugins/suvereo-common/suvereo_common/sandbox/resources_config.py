from pydantic import BaseModel, Field


class SandboxResourcesConfig(BaseModel):
    """What a caller asks for; unset fields fall back to the instance defaults, and all are capped at its maximums."""

    template: str | None = None
    memory_mb: int | None = None
    cpus: float | None = None
    command_timeout_seconds: int | None = None
    network: bool = False
    env: dict[str, str] = Field(default_factory=dict, description="Non-secret configuration only.")


class ResolvedSandboxResourcesConfig(BaseModel):
    """A resources config with every value filled in and checked, as handed to a provider."""

    image: str
    memory_mb: int
    cpus: float
    workspace_mb: int
    command_timeout_seconds: int
    network: bool
    env: dict[str, str] = Field(default_factory=dict)
