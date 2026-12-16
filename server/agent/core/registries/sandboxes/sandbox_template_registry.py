from importlib import import_module

from suvereo_common.sandbox import SandboxError, SandboxTemplate

from pecl import settings


class SandboxTemplateRegistry:
    def get_templates(self) -> list[SandboxTemplate]:
        return [self._load_template(path) for path in settings.SANDBOX_TEMPLATES]

    def template_by_name(self, name: str) -> SandboxTemplate:
        templates = {template.name: template for template in self.get_templates()}
        if name not in templates:
            raise SandboxError(f"Unknown sandbox template '{name}'.")
        return templates[name]

    @staticmethod
    def _load_template(path: str) -> SandboxTemplate:
        module_path, name = path.rsplit(".", 1)
        template = getattr(import_module(module_path), name)
        if not isinstance(template, SandboxTemplate):
            raise ValueError(f"'{path}' is not a SandboxTemplate.")
        return template
