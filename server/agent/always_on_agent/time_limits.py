from django.conf import settings

SOFT_TIME_LIMIT_SECONDS = settings.ALWAYS_ON_AGENT_TURN_TIME_LIMIT_SECONDS
HARD_TIME_LIMIT_SECONDS = SOFT_TIME_LIMIT_SECONDS + 30
# Outlives the hard limit, so a turn can never run past its lock.
LOCK_TIMEOUT_SECONDS = HARD_TIME_LIMIT_SECONDS + 60
