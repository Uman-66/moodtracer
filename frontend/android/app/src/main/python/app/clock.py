from datetime import date, datetime
from zoneinfo import ZoneInfo

from .config import get_settings


def today_for_client(today: date | None) -> date:
    """Return the client's calendar date, or the configured server date.

    Calendar dates are never converted through timestamps. The browser sends its
    local date explicitly; the fallback only applies to direct API calls.
    """
    if today is not None:
        return today
    tz = ZoneInfo(get_settings().app_timezone)
    return datetime.now(tz).date()
