import inspect
import logging
from enum import StrEnum
from importlib import import_module
from typing import ClassVar, Generic, TypeVar

logger = logging.getLogger(__name__)

T = TypeVar("T")
U = TypeVar("U")


class PathType(StrEnum):
    CLASS = "class"
    MODULE = "module"


class BaseRegistry(Generic[T]):
    PathType = PathType
    plugin_base: type[T]

    def _get_plugin_class_by_path(self, path: str) -> type[T]:
        return self._get_class_by_path(path, self.plugin_base)

    # (plugin base, path) pairs already reported, so a broken path is logged once per process, not per request.
    _reported_unloadable_paths: ClassVar[set[tuple[type, str]]] = set()

    # For names only: a class that cannot load is skipped, so one broken plugin path does not break a whole list.
    def _loadable_plugin_classes(self, paths: list[str]) -> list[type[T]]:
        classes = []
        for path in paths:
            try:
                classes.append(self._get_plugin_class_by_path(path))
            except Exception:
                if (self.plugin_base, path) not in BaseRegistry._reported_unloadable_paths:
                    BaseRegistry._reported_unloadable_paths.add((self.plugin_base, path))
                    logger.exception(
                        "Cannot load the plugin class %s; it is left out where only names are needed.", path
                    )
        return classes

    @staticmethod
    def _get_class_by_path(path: str, base_class: type[U], path_type: PathType = PathType.CLASS) -> type[U]:
        if "." in path and path_type is PathType.CLASS:
            module_path, plugin_name = path.rsplit(".", 1)
        else:
            module_path, plugin_name = path, None
        try:
            plugin_module = import_module(module_path)
        except ModuleNotFoundError as e:
            raise ModuleNotFoundError(f"Cannot import module '{module_path}'.") from e
        plugins = [
            cls_name
            for cls_name, cls in inspect.getmembers(plugin_module, inspect.isclass)
            if issubclass(cls, base_class) and (plugin_name is None or cls_name == plugin_name)
        ]
        if not plugins:
            raise ValueError(f"No valid plugin classes found in module '{module_path}'.")
        return getattr(plugin_module, plugins[0])
