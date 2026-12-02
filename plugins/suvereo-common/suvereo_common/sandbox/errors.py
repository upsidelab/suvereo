class SandboxError(Exception):
    """Base class for sandbox errors."""


class SandboxDisabled(SandboxError):
    """The data set has no sandbox provider configured."""


class SandboxUnavailable(SandboxError):
    """The sandbox host can't be reached or the sandbox can't be started."""
