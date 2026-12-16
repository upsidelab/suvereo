from unittest.mock import MagicMock

import pytest
from pydantic import BaseModel
from suvereo_common.builder import AgentBuilder
from suvereo_common.tools import BaseFileTool


class ListTool(BaseFileTool):
    NAME = "list_files"
    DESCRIPTION = "Lists files"
    ARGS_SCHEMA = BaseModel
    RETURN_DIRECT = False

    def run(self) -> str:
        return ""


class ReadTool(ListTool):
    NAME = "read_files"


def _builder(file_upload: bool) -> AgentBuilder:
    agent_class = MagicMock(FILE_TOOLS=[ListTool, ReadTool])
    builder = AgentBuilder(agent_class=agent_class, config=MagicMock(), conversation_id=1, streaming=False)
    builder._file_upload = file_upload
    builder._build_file_tool = lambda config, default_llm, injector: config.tool_class
    return builder


class TestFileUploadSwitch:
    @pytest.mark.parametrize(("file_upload", "tools"), [(True, [ListTool, ReadTool]), (False, [])])
    def test_the_agent_gets_the_file_tools_only_when_it_accepts_uploads(self, file_upload, tools):
        builder = _builder(file_upload)

        assert builder._build_upload_file_tools(MagicMock(), MagicMock(), set()) == tools

    def test_file_tools_the_agent_already_has_are_skipped(self):
        builder = _builder(file_upload=True)

        assert builder._build_upload_file_tools(MagicMock(), MagicMock(), {"list_files"}) == [ReadTool]
