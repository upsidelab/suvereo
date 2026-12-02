from suvereo_common.sandbox import ResolvedSandboxSpec, SandboxError, SandboxSpec

from agent.core.registries.sandboxes import SandboxTemplateRegistry
from catalog.models import DataSet
from pecl import settings

LIMIT_NAMES = ("memory_mb", "cpus", "workspace_mb", "command_timeout_seconds")


class SandboxSpecResolver:
    def __init__(self, template_registry: SandboxTemplateRegistry | None = None):
        self._template_registry = template_registry or SandboxTemplateRegistry()

    def resolve(self, data_set: DataSet, spec: SandboxSpec | None = None) -> ResolvedSandboxSpec:
        spec = spec or SandboxSpec()
        if spec.network:
            raise SandboxError("Sandboxes have no network access.")
        template = self._template_registry.template_by_name(spec.template or settings.SANDBOX_DEFAULT_TEMPLATE)
        limits = {name: self._resolve_limit(data_set, name, getattr(spec, name, None)) for name in LIMIT_NAMES}
        return ResolvedSandboxSpec(image=template.image, network=False, env=spec.env, **limits)

    @staticmethod
    def _resolve_limit(data_set: DataSet, name: str, requested: float | None) -> float:
        maximum = settings.SANDBOX_MAX_LIMITS[name]
        if (data_set_maximum := getattr(data_set, f"sandbox_max_{name}")) is not None:
            maximum = min(maximum, data_set_maximum)
        value = min(settings.SANDBOX_DEFAULT_LIMITS[name] if requested is None else requested, maximum)
        if value <= 0:
            raise SandboxError(f"Sandbox {name} must be greater than 0.")
        return value
