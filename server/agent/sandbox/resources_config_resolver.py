from suvereo_common.sandbox import ResolvedSandboxResourcesConfig, SandboxError, SandboxResourcesConfig

from agent.core.registries.sandboxes import SandboxTemplateRegistry
from pecl import settings

RESOURCE_NAMES = ("memory_mb", "cpus", "workspace_mb", "command_timeout_seconds")


class SandboxResourcesConfigResolver:
    def __init__(self, template_registry: SandboxTemplateRegistry | None = None):
        self._template_registry = template_registry or SandboxTemplateRegistry()

    def resolve(self, requested: SandboxResourcesConfig | None = None) -> ResolvedSandboxResourcesConfig:
        requested = requested or SandboxResourcesConfig()
        if requested.network:
            raise SandboxError("Sandboxes have no network access.")
        template = self._template_registry.template_by_name(requested.template or settings.SANDBOX_DEFAULT_TEMPLATE)
        resources = {name: self._resolve_resource(name, getattr(requested, name, None)) for name in RESOURCE_NAMES}
        return ResolvedSandboxResourcesConfig(image=template.image, network=False, env=requested.env, **resources)

    @staticmethod
    def _resolve_resource(name: str, requested: float | None) -> float:
        default = settings.SANDBOX_DEFAULT_RESOURCES[name]
        value = min(default if requested is None else requested, settings.SANDBOX_MAX_RESOURCES[name])
        if value <= 0:
            raise SandboxError(f"Sandbox {name} must be greater than 0.")
        return value
