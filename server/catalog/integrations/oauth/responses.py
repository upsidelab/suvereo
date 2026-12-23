from enum import StrEnum
from string import Template
from urllib.parse import urlencode

from django.http import HttpResponse, HttpResponseRedirect
from django.utils.html import escape

from catalog.integrations.oauth import config

#: Path on the frontend the popup is handed back to once the exchange is done.
COMPLETE_PATH = "/oauth/complete"

# Shown only when ECL_OAUTH_FRONTEND_URL is unset. The colours mirror --surface-canvas, --surface-panel, --text-primary,
# --text-tertiary and --border-control in frontend/src/styles/tokens.css, light and dark.
_DEAD_END_PAGE = Template("""<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>$title</title>
<style>
  :root { color-scheme: light dark; --canvas: #F4F4F6; --panel: #FFFFFF; --text: #111116; --muted: #6E6E7A;
    --border: rgb(17 17 22 / 8%); }
  @media (prefers-color-scheme: dark) { :root { --canvas: #0B0B0E; --panel: #111116; --text: #F6F6F8;
    --muted: #8B8B97; --border: rgb(255 255 255 / 10%); } }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: var(--canvas);
    color: var(--text); font: 14px/1.5 "Geist", ui-sans-serif, system-ui, sans-serif; }
  main { max-width: 22rem; margin: 1.5rem; padding: 1.5rem; background: var(--panel);
    border: 1px solid var(--border); border-radius: 12px; }
  h1 { margin: 0 0 0.5rem; font-size: 16px; font-weight: 600; }
  p { margin: 0; color: var(--muted); }
</style>
<main><h1>$title</h1><p>$text</p></main>
</html>
""")


class PopupOutcome(StrEnum):
    CONNECTED = "connected"
    FAILED = "failed"
    EXPIRED = "expired"


def hand_back(state: str, origin: str, outcome: PopupOutcome) -> HttpResponse:
    return HttpResponseRedirect(f"{origin}{COMPLETE_PATH}?{urlencode({'state': state, 'outcome': outcome})}")


def cannot_return() -> HttpResponse:
    return dead_end(PopupOutcome.FAILED, "Couldn't return to the app", "Close this window and try again.")


def flow_expired() -> HttpResponse:
    return dead_end(
        PopupOutcome.EXPIRED,
        "This connection has expired",
        "It took too long, or was already used. Close this window and connect again from the form.",
    )


# No state goes with it: the panel the popup lands on may not be the window that opened it.
def dead_end(outcome: PopupOutcome, title: str, text: str) -> HttpResponse:
    if config.FRONTEND_URL:
        return HttpResponseRedirect(f"{config.FRONTEND_URL}{COMPLETE_PATH}?{urlencode({'outcome': outcome})}")
    return HttpResponse(_DEAD_END_PAGE.substitute(title=escape(title), text=escape(text)))
