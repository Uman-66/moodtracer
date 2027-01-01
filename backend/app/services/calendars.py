"""Calendar builders. Weekly views start on the requested week day (Monday by default)."""

import calendar
from collections.abc import Iterable
from datetime import date, timedelta

from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from ..errors import BadRequestError
from ..models import DailyEntry
from ..moods import MOOD_BY_SCORE, MOODS
from .analytics import month_bounds


def _stats_from_scores(entries: Iterable[tuple[date, int]], total_days: int) -> dict:
    """Compute average, extremes, counts and distribution in a single in-memory pass."""
    counts = {score: 0 for score in range(1, 11)}
    recorded = 0
    total_score = 0
    high_score: int | None = None
    low_score: int | None = None
    high_dates: list[date] = []
    low_dates: list[date] = []

    for entry_date, score in entries:
        counts[score] += 1
        recorded += 1
        total_score += score
        if high_score is None or score > high_score:
            high_score = score
            high_dates = [entry_date]
        elif score == high_score:
            high_dates.append(entry_date)
        if low_score is None or score < low_score:
            low_score = score
            low_dates = [entry_date]
        elif score == low_score:
            low_dates.append(entry_date)

    high_dates.sort()
    low_dates.sort()

    levels = [
        {
            "score": mood["score"],
            "label": mood["label"],
            "color": mood["color"],
            "count": counts[mood["score"]],
            "percentage": round(counts[mood["score"]] / recorded * 100, 1) if recorded else 0.0,
        }
        for mood in MOODS
    ]
    return {
        "average": round(total_score / recorded, 2) if recorded else None,
        "highest": {"mood_score": high_score, "dates": high_dates, "count": len(high_dates)} if high_score is not None else None,
        "lowest": {"mood_score": low_score, "dates": low_dates, "count": len(low_dates)} if low_score is not None else None,
        "recorded_days": recorded,
        "total_days": total_days,
        "missing_days": total_days - recorded,
        "distribution": levels,
    }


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
    stats = _stats_from_scores(((e.entry_date, e.mood_score) for e in entries.values()), 7)
    return {
        "start_date": start,
        "end_date": end,
        "week_start": week_start,
        "days": days,
        "stats": stats,
    }


def month_calendar(session: Session, year: int, month: int, week_start: str = "monday") -> dict:
    offset = _week_offset(week_start)
    start, end = month_bounds(year, month)
    entries = _entries_by_date(session, start, end)
    days_in_month = end.day
    first_weekday = start.weekday()
    leading_blanks = (first_weekday - offset) % 7
    days = [_day_cell(start + timedelta(days=i), entries.get(start + timedelta(days=i)), True) for i in range(days_in_month)]
    stats = _stats_from_scores(((e.entry_date, e.mood_score) for e in entries.values()), days_in_month)
    return {
        "year": year,
        "month": month,
        "week_start": week_start,
        "first_weekday": first_weekday,
        "leading_blanks": leading_blanks,
        "days_in_month": days_in_month,
        "days": days,
        "stats": stats,
    }


def year_calendar(session: Session, year: int) -> dict:
    """Build the entire Year in Pixels payload from a single lightweight SQL query."""
    start, end = date(year, 1, 1), date(year, 12, 31)
    has_notes_expr = case((func.length(func.coalesce(DailyEntry.notes, "")) > 0, True), else_=False)
    rows = session.execute(
        select(DailyEntry.id, DailyEntry.entry_date, DailyEntry.mood_score, DailyEntry.title, has_notes_expr)
        .where(DailyEntry.entry_date >= start, DailyEntry.entry_date <= end)
        .order_by(DailyEntry.entry_date.asc())
    ).all()

    by_date: dict[date, tuple] = {}
    month_scores: dict[int, list[int]] = {m: [] for m in range(1, 13)}
    score_pairs: list[tuple[date, int]] = []
    for row in rows:
        entry_id, entry_date, mood_score, title, has_notes = row
        by_date[entry_date] = row
        month_scores[entry_date.month].append(int(mood_score))
        score_pairs.append((entry_date, int(mood_score)))

    months = []
    month_averages = []
    for month in range(1, 13):
        m_start, m_end = month_bounds(year, month)
        days_in_month = m_end.day
        days = []
        for i in range(days_in_month):
            day = m_start + timedelta(days=i)
            row = by_date.get(day)
            if row is None:
                days.append(
                    {
                        "date": day,
                        "day": day.day,
                        "weekday": day.weekday(),
                        "has_entry": False,
                        "mood_score": None,
                        "mood_label": None,
                        "mood_color": None,
                        "has_notes": False,
                        "has_title": False,
                        "entry_id": None,
                        "title": None,
                    }
                )
            else:
                entry_id, _, mood_score, title, has_notes = row
                mood = MOOD_BY_SCORE[mood_score]
                days.append(
                    {
                        "date": day,
                        "day": day.day,
                        "weekday": day.weekday(),
                        "has_entry": True,
                        "mood_score": mood_score,
                        "mood_label": mood["label"],
                        "mood_color": mood["color"],
                        "has_notes": bool(has_notes),
                        "has_title": bool(title),
                        "entry_id": entry_id,
                        "title": title,
                    }
                )

        m_scores = month_scores[month]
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
            {
                "month": month,
                "month_name": calendar.month_name[month],
                "average": round(sum(m_scores) / len(m_scores), 2) if m_scores else None,
                "recorded_days": len(m_scores),
            }
        )

    is_leap = calendar.isleap(year)
    total_days = 366 if is_leap else 365
    stats = _stats_from_scores(score_pairs, total_days)
    stats.pop("missing_days", None)
    stats["monthly_averages"] = month_averages
    return {
        "year": year,
        "is_leap_year": is_leap,
        "total_days": total_days,
        "months": months,
        "stats": stats,
    }
