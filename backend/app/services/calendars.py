"""Calendar builders. Weekly views start on the requested week day (Monday by default)."""

import calendar
from datetime import date, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..errors import BadRequestError
from ..models import DailyEntry
from ..moods import MOOD_BY_SCORE
from .analytics import average_score, best_and_lowest, distribution, month_bounds


def _day_cell(day: date, entry: DailyEntry | None, include_content: bool = False) -> dict:
    cell = {
        "date": day,
        "day": day.day,
        "weekday": day.weekday(),
        "has_entry": entry is not None,
        "mood_score": None,
        "mood_label": None,
        "mood_color": None,
        "has_notes": False,
        "has_title": False,
        "entry_id": None,
        "title": None,
    }
    if entry is not None:
        mood = MOOD_BY_SCORE[entry.mood_score]
        cell.update(
            {
                "mood_score": entry.mood_score,
                "mood_label": mood["label"],
                "mood_color": mood["color"],
                "has_notes": bool(entry.notes),
                "has_title": bool(entry.title),
                "entry_id": entry.id,
                "title": entry.title,
            }
        )
    if include_content and entry is not None:
        cell["notes_preview"] = (entry.notes or "")[:160] or None
        cell["tags"] = [{"id": tag.id, "name": tag.name, "color": tag.color} for tag in entry.tags]
    return cell


def _entries_by_date(session: Session, start: date, end: date) -> dict[date, DailyEntry]:
    rows = session.scalars(
        select(DailyEntry).where(DailyEntry.entry_date >= start, DailyEntry.entry_date <= end)
    ).all()
    return {entry.entry_date: entry for entry in rows}


def _week_offset(week_start: str) -> int:
    if week_start == "monday":
        return 0
    if week_start == "sunday":
        return 6
    raise BadRequestError("'week_start' must be 'monday' or 'sunday'")


def week_calendar(session: Session, day: date, week_start: str = "monday") -> dict:
    offset = _week_offset(week_start)
    start = day - timedelta(days=(day.weekday() - offset) % 7)
    end = start + timedelta(days=6)
    entries = _entries_by_date(session, start, end)
    days = [_day_cell(start + timedelta(days=i), entries.get(start + timedelta(days=i)), True) for i in range(7)]
    high, low = best_and_lowest(session, start, end)
    scores = [e.mood_score for e in entries.values()]
    dist = distribution(session, start, end)
    return {
        "start_date": start,
        "end_date": end,
        "week_start": week_start,
        "days": days,
        "stats": {
            "average": average_score(session, start, end),
            "highest": high,
            "lowest": low,
            "recorded_days": len(scores),
            "total_days": 7,
            "missing_days": 7 - len(scores),
            "distribution": dist["levels"],
        },
    }


def month_calendar(session: Session, year: int, month: int, week_start: str = "monday") -> dict:
    offset = _week_offset(week_start)
    start, end = month_bounds(year, month)
    entries = _entries_by_date(session, start, end)
    days_in_month = end.day
    first_weekday = start.weekday()
    leading_blanks = (first_weekday - offset) % 7
    days = [_day_cell(start + timedelta(days=i), entries.get(start + timedelta(days=i)), True) for i in range(days_in_month)]
    high, low = best_and_lowest(session, start, end)
    dist = distribution(session, start, end)
    return {
        "year": year,
        "month": month,
        "week_start": week_start,
        "first_weekday": first_weekday,
        "leading_blanks": leading_blanks,
        "days_in_month": days_in_month,
        "days": days,
        "stats": {
            "average": average_score(session, start, end),
            "highest": high,
            "lowest": low,
            "recorded_days": len(entries),
            "total_days": days_in_month,
            "missing_days": days_in_month - len(entries),
            "distribution": dist["levels"],
        },
    }


def year_calendar(session: Session, year: int) -> dict:
    start, end = date(year, 1, 1), date(year, 12, 31)
    entries = _entries_by_date(session, start, end)
    months = []
    month_averages = []
    for month in range(1, 13):
        m_start, m_end = month_bounds(year, month)
        days_in_month = m_end.day
        days = [_day_cell(m_start + timedelta(days=i), entries.get(m_start + timedelta(days=i))) for i in range(days_in_month)]
        avg = average_score(session, m_start, m_end)
        recorded = sum(1 for day in days if day["has_entry"])
        months.append(
            {
                "month": month,
                "month_name": calendar.month_name[month],
                "days_in_month": days_in_month,
                "leading_blanks": m_start.weekday(),  # year grid always uses Monday-first columns
                "days": days,
            }
        )
        month_averages.append(
            {"month": month, "month_name": calendar.month_name[month], "average": avg, "recorded_days": recorded}
        )
    high, low = best_and_lowest(session, start, end)
    dist = distribution(session, start, end)
    return {
        "year": year,
        "is_leap_year": calendar.isleap(year),
        "total_days": 366 if calendar.isleap(year) else 365,
        "months": months,
        "stats": {
            "average": average_score(session, start, end),
            "highest": high,
            "lowest": low,
            "recorded_days": len(entries),
            "total_days": 366 if calendar.isleap(year) else 365,
            "distribution": dist["levels"],
            "monthly_averages": month_averages,
        },
    }
