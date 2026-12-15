from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

import pytest
from django.core.cache import caches
from django.urls import reverse

from catalog.integrations.oauth import storage as oauth_storage
from catalog.integrations.registry import IntegrationPluginRegistry
from catalog.tests.integration_mocks import MockOAuthIntegration, mock_pending_authorization

pytestmark = pytest.mark.django_db

ORIGIN = "https://app.example.com"
STATE = "state-123"


@pytest.fixture(autouse=True)
def _isolated_flows(settings):
    settings.CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}
    caches["default"].clear()
    yield
    caches["default"].clear()


@pytest.fixture(autouse=True)
def _flow(_isolated_flows, admin_user, data_set):
    oauth_storage.store(
        STATE,
        {
            "integration_type": "mock_oauth",
            "data_set_id": data_set.pk,
            "pending": mock_pending_authorization(),
            "origin": ORIGIN,
            "user_id": admin_user.pk,
        },
    )


@pytest.fixture(autouse=True)
def _mock_oauth_plugin():
    with patch.object(IntegrationPluginRegistry, "get_plugin_class_by_type", return_value=MockOAuthIntegration):
        yield


def _popup_query(client, **params) -> dict:
    response = client.get(reverse("integration-oauth-callback"), {"state": STATE, **params})
    location = urlsplit(response["Location"])
    assert f"{location.scheme}://{location.netloc}{location.path}" == f"{ORIGIN}/oauth/complete"
    return parse_qs(location.query)


class TestThePopupIsToldTheOutcome:
    def test_a_completed_exchange_is_connected(self, client):
        assert _popup_query(client, code="abc") == {"state": [STATE], "outcome": ["connected"]}

    def test_a_provider_refusal_is_failed(self, client):
        query = _popup_query(client, error="access_denied", error_description="User said no")

        assert query == {"state": [STATE], "outcome": ["failed"]}

    def test_a_callback_without_a_code_is_failed(self, client):
        assert _popup_query(client)["outcome"] == ["failed"]

    def test_an_exchange_that_raises_is_failed(self, client):
        with patch.object(MockOAuthIntegration, "oauth_exchange_code", side_effect=RuntimeError("token endpoint down")):
            assert _popup_query(client, code="abc")["outcome"] == ["failed"]

    def test_an_exchange_that_returns_no_config_is_failed(self, client):
        with patch.object(MockOAuthIntegration, "oauth_exchange_code", return_value=None):
            assert _popup_query(client, code="abc")["outcome"] == ["failed"]
