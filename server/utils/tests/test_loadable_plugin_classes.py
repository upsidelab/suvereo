import logging
from collections import OrderedDict

import pytest
from utils.base_registry import BaseRegistry


class AnyClassRegistry(BaseRegistry[object]):
    plugin_base = object


@pytest.fixture(autouse=True)
def nothing_reported_yet():
    BaseRegistry._reported_unloadable_paths.clear()
    yield
    BaseRegistry._reported_unloadable_paths.clear()


class TestLoadablePluginClasses:
    def test_skips_a_path_that_cannot_load_and_keeps_the_rest(self, caplog):
        with caplog.at_level(logging.ERROR):
            classes = AnyClassRegistry()._loadable_plugin_classes(
                ["uninstalled.plugin.Gone", "collections.OrderedDict"]
            )

        assert classes == [OrderedDict]
        assert "uninstalled.plugin.Gone" in caplog.text

    def test_reports_a_broken_path_once_per_process(self, caplog):
        with caplog.at_level(logging.ERROR):
            AnyClassRegistry()._loadable_plugin_classes(["uninstalled.plugin.Gone"])
            AnyClassRegistry()._loadable_plugin_classes(["uninstalled.plugin.Gone"])

        assert len(caplog.records) == 1
