from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

import pytest
from django.core.cache import caches
from django.core.exceptions import ImproperlyConfigured
from django.urls import reverse
from rest_framework import status

from catalog.integrations.oauth import config as oauth_config
from catalog.integrations.oauth import storage as oauth_storage
from catalog.integrations.oauth.origin import panel_origin
from catalog.integrations.registry import IntegrationPluginRegistry
from catalog.tests.integration_mocks import MockOAuthIntegration, mock_pending_authorization

pytestmark = pytest.mark.django_db

ORIGIN = "https://app.example.com"
FRONTEND_URL = "https://panel.example.com"
STATE = "state-123"
UNTRUSTED_STATE = "state-456"


@pytest.fixture(autouse=True)
def _isolated_flows(settings):
    settings.CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}
    caches["default"].clear()
    yield
    caches["default"].clear()


@pytest.fixture(autouse=True)
def _flows(_isolated_flows, admin_user, data_set):
    for state, origin in ((STATE, ORIGIN), (UNTRUSTED_STATE, "")):
        oauth_storage.store(
            state,
            {
                "integration_type": "mock_oauth",
                "data_set_id": data_set.pk,
                "pending": mock_pending_authorization(state=state),
                "origin": origin,
                "user_id": admin_user.pk,
            },
        )


@pytest.fixture(autouse=True)
def _mock_oauth_plugin():
    with patch.object(IntegrationPluginRegistry, "get_plugin_class_by_type", return_value=MockOAuthIntegration):
        yield


@pytest.fixture(autouse=True)
def _no_frontend_url(monkeypatch):
    monkeypatch.setattr(oauth_config, "FRONTEND_URL", "")


@pytest.fixture
def frontend_url(monkeypatch):
    monkeypatch.setattr(oauth_config, "FRONTEND_URL", FRONTEND_URL)


def _callback(client, state: str = STATE, **params):
    return client.get(reverse("integration-oauth-callback"), {"state": state, **params})


def _popup_query(response, base: str = ORIGIN) -> dict:
    location = urlsplit(response["Location"])
    assert f"{location.scheme}://{location.netloc}{location.path}" == f"{base}/oauth/complete"
    return parse_qs(location.query)


class TestThePopupIsToldTheOutcome:
    def test_a_completed_exchange_is_connected(self, client):
        assert _popup_query(_callback(client, code="abc")) == {"state": [STATE], "outcome": ["connected"]}

    def test_a_provider_refusal_is_failed(self, client):
        response = _callback(client, error="access_denied", error_description="User said no")

        assert _popup_query(response) == {"state": [STATE], "outcome": ["failed"]}

    def test_a_callback_without_a_code_is_failed(self, client):
        assert _popup_query(_callback(client))["outcome"] == ["failed"]

    def test_an_exchange_that_raises_is_failed(self, client):
        with patch.object(MockOAuthIntegration, "oauth_exchange_code", side_effect=RuntimeError("token endpoint down")):
            assert _popup_query(_callback(client, code="abc"))["outcome"] == ["failed"]

    def test_an_exchange_that_returns_no_config_is_failed(self, client):
        with patch.object(MockOAuthIntegration, "oauth_exchange_code", return_value=None):
            assert _popup_query(_callback(client, code="abc"))["outcome"] == ["failed"]


class TestAnExpiredFlow:
    def test_goes_to_the_panel_when_its_url_is_set(self, client, frontend_url):
        response = _callback(client, state="never-issued", code="abc")

        assert _popup_query(response, base=FRONTEND_URL) == {"outcome": ["expired"]}

    def test_gets_a_page_of_its_own_otherwise(self, client):
        response = _callback(client, state="never-issued", code="abc")

        assert response.status_code == status.HTTP_200_OK
        assert "<h1>This connection has expired</h1>" in response.content.decode()


class TestAFlowWithNoTrustedOrigin:
    def test_goes_to_the_panel_as_failed_without_its_state(self, client, frontend_url):
        response = _callback(client, state=UNTRUSTED_STATE, code="abc")

        assert _popup_query(response, base=FRONTEND_URL) == {"outcome": ["failed"]}

    def test_gets_a_page_of_its_own_otherwise(self, client):
        response = _callback(client, state=UNTRUSTED_STATE, code="abc")

        assert response.status_code == status.HTTP_200_OK
        assert "<h1>Couldn&#x27;t return to the app</h1>" in response.content.decode()

    def test_a_client_that_polls_still_gets_the_result(self, client, admin_api_client):
        _callback(client, state=UNTRUSTED_STATE, code="abc")

        response = admin_api_client.get(reverse("integration-oauth-result"), {"state": UNTRUSTED_STATE})

        assert response.json()["status"] == "ready"
        assert response.json()["config"]


class TestThePanelIsATrustedOrigin:
    @pytest.fixture
    def start(self, admin_api_client, data_set):
        def start(origin: str) -> str:
            url = reverse("integration-oauth-start", kwargs={"data_set_id": data_set.pk})
            admin_api_client.post(url, {"type": "mock_oauth", "config": {}}, format="json", HTTP_ORIGIN=origin)
            return oauth_storage.pop(STATE)["origin"]

        return start

    def test_a_flow_started_from_the_panel_returns_there(self, start, frontend_url):
        assert start(FRONTEND_URL) == FRONTEND_URL

    def test_only_the_panel_is_added(self, start, frontend_url):
        assert start("https://elsewhere.example.com") == ""

    def test_nothing_is_added_while_unset(self, start):
        assert start(FRONTEND_URL) == ""


class TestThePanelUrlMustBeAnOrigin:
    @pytest.mark.parametrize(
        ("value", "origin"),
        [
            ("", ""),
            ("https://suvereo.example.com", "https://suvereo.example.com"),
            ("http://localhost:10001/", "http://localhost:10001"),
            ("HTTPS://Suvereo.Example.com:443", "https://suvereo.example.com"),
            ("http://[::1]:8080", "http://[::1]:8080"),
            ("http://[0:0:0:0:0:0:0:1]:80", "http://[::1]"),
            ("https://[2001:DB8:0:0:0:0:0:1]", "https://[2001:db8::1]"),
            ("http://[::FFFF:7F00:1]:3000", "http://[::ffff:7f00:1]:3000"),
            ("http://[1:0:0:2:0:0:0:3]", "http://[1:0:0:2::3]"),
            ("http://[1:0:0:2:0:0:3:4]", "http://[1::2:0:0:3:4]"),
            ("http://127.0.0.1:3000", "http://127.0.0.1:3000"),
            ("http://suvereo_panel:8080", "http://suvereo_panel:8080"),
            ("https://xn--bcher-kva.example", "https://xn--bcher-kva.example"),
            ("https://suvereo.example.com.", "https://suvereo.example.com."),
            ("http://localhost:", "http://localhost"),
        ],
    )
    def test_an_origin_is_kept_as_browsers_send_it(self, value, origin):
        assert panel_origin(value) == origin

    @pytest.mark.parametrize(
        "value",
        [
            "suvereo.example.com",
            "ftp://suvereo.example.com",
            "https://suvereo.example.com/panel",
            "https://suvereo.example.com/?x=1",
            "https://admin@suvereo.example.com",
            "https://suvereo.example.com:99999",
            "http://[zz::1]",
            "http://[fe80::1%eth0]",
            "http://[v1.fe]",
            "https://bücher.example",
            "https://suvereo.example.com\\",
            "https://%65xample.com",
            "http://127.1:3000",
            "http://0x7f.0.0.1",
            "http://1.2.3.256",
            "http://panel[::1]:8080",
            "http://[::1]]",
            "http://[::1]x",
            "http://panel:+3000",
            "http://panel:8_0",
            "https://a\tb.example",
            "https://suvereo.example.\u212aom",
        ],
    )
    def test_anything_else_is_refused(self, value):
        with pytest.raises(ImproperlyConfigured):
            panel_origin(value)
