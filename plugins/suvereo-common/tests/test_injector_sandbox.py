from unittest.mock import MagicMock

import pytest
from suvereo_common.injectors import Injector
from suvereo_common.sandbox import BaseSandbox, SandboxDisabled
from suvereo_common.structures import RepositoriesInstances


def _injector(sandbox: BaseSandbox | None = None) -> Injector:
    return Injector(repositories=MagicMock(spec=RepositoriesInstances), chat_history=MagicMock(), sandbox=sandbox)


def test_sandbox_is_disabled_when_none_is_given():
    with pytest.raises(SandboxDisabled):
        _ = _injector().sandbox


def test_sandbox_is_the_one_given():
    sandbox = MagicMock(spec=BaseSandbox)

    assert _injector(sandbox).sandbox is sandbox
