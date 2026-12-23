import pytest
from django.urls import reverse
from model_bakery import baker
from suvereo_common.integrations import BaseIntegration, BaseToolProvidingIntegration

from catalog.models import Integration

pytestmark = pytest.mark.django_db

HERE = "catalog.integrations.tests.test_provides_tools"


class NotesIntegration(BaseIntegration):
    TYPE = "notes"
    NAME = "Notes"


class ToolServerIntegration(BaseToolProvidingIntegration):
    TYPE = "tool-server"
    NAME = "Tool server"

    async def get_tools(self) -> list:
        return []


@pytest.fixture(autouse=True)
def plugins(settings):
    settings.CATALOG_INTEGRATION_PLUGINS = [f"{HERE}.NotesIntegration", f"{HERE}.ToolServerIntegration"]


class TestProvidesTools:
    def test_integration_types_say_which_ones_give_agents_tools(self, admin_api_client):
        response = admin_api_client.get(reverse("integration-types"))

        assert {row["type"]: row["provides_tools"] for row in response.data} == {"notes": False, "tool-server": True}

    def test_each_integration_says_whether_it_gives_agents_tools(self, admin_api_client, data_set):
        baker.make(Integration, dataset=data_set, type="notes", config={})
        baker.make(Integration, dataset=data_set, type="tool-server", config={})
        baker.make(Integration, dataset=data_set, type="uninstalled", config={})

        response = admin_api_client.get(reverse("integration-list", kwargs={"data_set_id": data_set.id}))

        assert {row["type"]: row["provides_tools"] for row in response.data} == {
            "notes": False,
            "tool-server": True,
            "uninstalled": False,
        }
