import os
import shutil
import subprocess
import tempfile

import pytest
from sandboxd.bash_session import BashSession
from sandboxd.python_session import PythonSession

BASH_MAJOR = int(subprocess.run(["bash", "-c", "echo ${BASH_VERSINFO[0]}"], capture_output=True, text=True).stdout)
requires_bash_4 = pytest.mark.skipif(BASH_MAJOR < 4, reason="aborting out of nested functions needs bash 4+")


@pytest.fixture
def work_dir():
    path = os.path.realpath(tempfile.mkdtemp(prefix="sbx"))
    os.makedirs(f"{path}/.run")
    yield path
    shutil.rmtree(path, ignore_errors=True)


@pytest.fixture
def shell(work_dir):
    session = BashSession(work_dir, f"{work_dir}/.run", interrupt_grace=0.5)
    yield session
    session.stop()


@pytest.fixture
def python(work_dir):
    session = PythonSession(work_dir, f"{work_dir}/.run", interrupt_grace=0.5)
    yield session
    session.stop()
