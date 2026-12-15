from enum import StrEnum
from urllib.parse import urlencode

from django.http import HttpResponse, HttpResponseRedirect
from django.utils.html import escape

#: Path on the frontend the popup is handed back to once the exchange is done.
COMPLETE_PATH = "/oauth/complete"


class PopupOutcome(StrEnum):
    CONNECTED = "connected"
    FAILED = "failed"


def hand_back(state: str, origin: str, outcome: PopupOutcome) -> HttpResponse:
    if not origin:
        return message_page("Could not return to the app. Close this window and try again.")
    return HttpResponseRedirect(f"{origin}{COMPLETE_PATH}?{urlencode({'state': state, 'outcome': outcome})}")


def message_page(text: str) -> HttpResponse:
    return HttpResponse(
        f"""<!doctype html>
<meta charset="utf-8">
<title>Connecting…</title>
<body style="font:14px system-ui;padding:2rem;color:#444"><p>{escape(text)}</p></body>"""
    )
