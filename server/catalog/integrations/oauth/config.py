from environ import Env

from catalog.integrations.oauth.origin import panel_origin

env = Env()

BASE_URL = env.str("ECL_OAUTH_BASE_URL", default="").strip()

FLOW_LIFETIME_SECONDS = 15 * 60

RESULT_LIFETIME_SECONDS = 5 * 60

CLIENT_LIFETIME_SECONDS = 30 * 24 * 60 * 60


#: The panel's origin: trusted to receive popups, and where a popup with nowhere else to go is sent.
FRONTEND_URL = panel_origin(env.str("ECL_OAUTH_FRONTEND_URL", default="").strip())
