from .errors import SandboxDisabled, SandboxError, SandboxUnavailable
from .provider import BaseSandboxProvider
from .registry import BaseSandboxProviderRegistry
from .result import ExecResult, FileInfo
from .sandbox import BaseSandbox
from .scoped_sandbox import ScopedSandbox
from .scopes import conversation_scope, execution_scope
from .service import BaseSandboxService
from .spec import ResolvedSandboxSpec, SandboxSpec
from .template import SandboxTemplate

__all__ = [
    "BaseSandbox",
    "BaseSandboxProvider",
    "BaseSandboxProviderRegistry",
    "BaseSandboxService",
    "ExecResult",
    "FileInfo",
    "ResolvedSandboxSpec",
    "SandboxDisabled",
    "SandboxError",
    "SandboxSpec",
    "SandboxTemplate",
    "SandboxUnavailable",
    "ScopedSandbox",
    "conversation_scope",
    "execution_scope",
]
