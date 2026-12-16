from pydantic import BaseModel


class SandboxTemplate(BaseModel):
    """A named image a plugin or domain definition offers for sandboxes, built FROM suvereo/sandbox-base."""

    name: str
    image: str
    description: str = ""
