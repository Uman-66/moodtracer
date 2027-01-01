"""All statistics are computed from daily_entries on request. Nothing is stored twice."""

import calendar
from datetime import date, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..errors import BadRequestError
from ..models import DailyEntry
from ..moods import MOOD_BY_SCORE, MOODS


def month_bounds(year: int, month: int) -> tuple[date, date]:
    last = calendar.monthrange(year, month)[1]
    return date(year, month, 1), date(year, month, last)


def average_score(session: Session, start: date | None = None, end: date | None = None) -> float | None:
    stmt = select(func.avg(DailyEntry.mood_score))
    if start is not None:
        stmt = stmt.where(DailyEntry.entry_date >= start)
    if end is not None:
        stmt = stmt.where(DailyEntry.entry_date <= end)
    value = session.scalar(stmt)
    return round(float(value), 2) if value is not None else None


def best_and_lowest(session: Session, start: date | None = None, end: date | None = None) -> tuple[dict | None, dict | None]:
    def build(stmt) -> dict | None:
        stmt = stmt
        if start is not None:
            stmt = stmt.where(DailyEntry.entry_date >= start)
        if end is not None:
            stmt = stmt.where(DailyEntry.entry_date <= end)
        score = session.scalar(stmt)
        if score is None:
            return None
        dates_stmt = select(DailyEntry.entry_date).where(DailyEntry.mood_score == score)
        if start is not None:
            dates_stmt = dates_stmt.where(DailyEntry.entry_date >= start)
        if end is not None:
            dates_stmt = dates_stmt.where(DailyEntry.entry_date <= end)
        dates = sorted(session.scalars(dates_stmt).all())
        return {"mood_score": int(score), "dates": dates, "count": len(dates)}

    high = build(select(func.max(DailyEntry.mood_score)))
    low = build(select(func.min(DailyEntry.mood_score)))
    return high, low


def distribution(session: Session, start: date | None = None, end: date | None = None) -> dict:
    stmt = select(DailyEntry.mood_score, func.count()).group_by(DailyEntry.mood_score)
    if start is not None:
        stmt = stmt.where(DailyEntry.entry_date >= start)
    if end is not None:
        stmt = stmt.where(DailyEntry.entry_date <= end)
    counts = {int(score): int(count) for score, count in session.execute(stmt).all()}
    total = sum(counts.values())
    levels = []
    for mood in MOODS:
        count = counts.get(mood["score"], 0)
        levels.append(
            {
                "score": mood["score"],
                "label": mood["label"],
                "color": mood["color"],
                "count": count,
                "percentage": round(count / total * 100, 1) if total else 0.0,
            }
        )
    return {
        "total_recorded_days": total,
        "levels": levels,
        "average": average_score(session, start, end),
        "start": start,
        "end": end,
    }


def streaks(session: Session, today: date) -> dict:
    dates = sorted(session.scalars(select(DailyEntry.entry_date)).all())
    date_set = set(dates)

    current = 0
    cursor = today if today in date_set else today - timedelta(days=1)
    while cursor in date_set:
        current += 1
        cursor -= timedelta(days=1)

    longest = 0
    run = 0
    previous: date | None = None
    for d in dates:
        if previous is not None and d - previous == timedelta(days=1):
            run += 1
        else:
            run = 1
        longest = max(longest, run)
        previous = d

    return {
        "current_streak": current,
        "longest_streak": longest,
        "total_recorded_days": len(dates),
        "last_recorded_date": dates[-1] if dates else None,
    }


def checkin_consistency(session: Session, start: date, end: date) -> dict:
    if start > end:
        raise BadRequestError("'start' must be on or before 'end'")
    total_days = (end - start).days + 1
    recorded = session.scalar(
        select(func.count()).select_from(DailyEntry).where(DailyEntry.entry_date >= start, DailyEntry.entry_date <= end)
    ) or 0
    return {
        "start": start,
        "end": end,
        "total_days": total_days,
        "recorded_days": int(recorded),
        "missing_days": total_days - int(recorded),
        "checkin_percentage": round(int(recorded) / total_days * 100, 1),
    }


def trends(session: Session, today: date, days: int) -> dict:
    if days < 1 or days > 3660:
        raise BadRequestError("'days' must be between 1 and 3660")
    start = today - timedelta(days=days - 1)
    rows = session.scalars(
        select(DailyEntry)
        .where(DailyEntry.entry_date >= start, DailyEntry.entry_date <= today)
        .order_by(DailyEntry.entry_date.asc())
    ).all()
    points = []
    for entry in rows:
        mood = MOOD_BY_SCORE[entry.mood_score]
        points.append(
            {
                "date": entry.entry_date,
                "mood_score": entry.mood_score,
                "mood_label": mood["label"],
                "mood_color": mood["color"],
            }
        )
    scores = [p["mood_score"] for p in points]
    return {
        "days": days,
        "start": start,
        "end": today,
        "points": points,
        "recorded_days": len(points),
        "average": round(sum(scores) / len(scores), 2) if scores else None,
        "highest": max(scores) if scores else None,
        "lowest": min(scores) if scores else None,
    }


def monthly_comparison(session: Session, year: int) -> dict:
    rows = session.execute(
        select(DailyEntry.entry_date, DailyEntry.mood_score)
        .where(DailyEntry.entry_date >= date(year, 1, 1), DailyEntry.entry_date <= date(year, 12, 31))
        .order_by(DailyEntry.entry_date.asc())
    ).all()
    buckets: dict[int, list[int]] = {m: [] for m in range(1, 13)}
    for entry_date, score in rows:
        buckets[entry_date.month].append(score)
    months = []
    for month in range(1, 13):
        scores = buckets[month]
        months.append(
            {
                "month": month,
                "month_name": calendar.month_name[month],
                "average": round(sum(scores) / len(scores), 2) if scores else None,
                "recorded_days": len(scores),
                "total_days": calendar.monthrange(year, month)[1],
                "highest": max(scores) if scores else None,
                "lowest": min(scores) if scores else None,
            }
        )
    return {"year": year, "months": months}


def summary(session: Session, today: date) -> dict:
    """Compute the dashboard summary from a single lightweight SQL query."""
    month_start, month_end = month_bounds(today.year, today.month)
    year_start, year_end = date(today.year, 1, 1), date(today.year, 12, 31)
    rows = session.execute(
        select(DailyEntry.entry_date, DailyEntry.mood_score).order_by(DailyEntry.entry_date.asc())
    ).all()

    dates: list[date] = []
    date_set: set[date] = set()
    month_scores: list[int] = []
    year_scores: list[int] = []
    high_score: int | None = None
    low_score: int | None = None
    high_dates: list[date] = []
    low_dates: list[date] = []

    for entry_date, score in rows:
        score = int(score)
        dates.append(entry_date)
        date_set.add(entry_date)
        if month_start <= entry_date <= month_end:
            month_scores.append(score)
        if year_start <= entry_date <= year_end:
            year_scores.append(score)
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

    current = 0
    cursor = today if today in date_set else today - timedelta(days=1)
    while cursor in date_set:
        current += 1
        cursor -= timedelta(days=1)

    longest = 0
    run = 0
    previous: date | None = None
    for d in dates:
        if previous is not None and d - previous == timedelta(days=1):
            run += 1
        else:
            run = 1
        if run > longest:
            longest = run
        previous = d

    return {
        "today": today,
        "recorded_today": today in date_set,
        "month_average": round(sum(month_scores) / len(month_scores), 2) if month_scores else None,
        "year_average": round(sum(year_scores) / len(year_scores), 2) if year_scores else None,
        "total_recorded_days": len(dates),
        "best_day": {"mood_score": high_score, "dates": high_dates, "count": len(high_dates)} if high_score is not None else None,
        "lowest_day": {"mood_score": low_score, "dates": low_dates, "count": len(low_dates)} if low_score is not None else None,
        "current_streak": current,
        "longest_streak": longest,
        "last_recorded_date": dates[-1] if dates else None,
    }
