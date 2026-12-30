from datetime import date, timedelta

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from ..clock import today_for_client
from ..database import get_db
from ..errors import BadRequestError
from ..services import analytics as svc

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


@router.get("/summary")
def get_summary(today: date | None = None, db: Session = Depends(get_db)):
    return svc.summary(db, today_for_client(today))


@router.get("/distribution")
def get_distribution(
    start: date | None = None,
    end: date | None = None,
    year: int | None = Query(default=None, ge=1900, le=2200),
    db: Session = Depends(get_db),
):
    if year is not None:
        start, end = date(year, 1, 1), date(year, 12, 31)
    if start and end and start > end:
        raise BadRequestError("'start' must be on or before 'end'")
    return svc.distribution(db, start, end)


@router.get("/trends")
def get_trends(
    days: int = Query(default=30, ge=1, le=3660),
    today: date | None = None,
    db: Session = Depends(get_db),
):
    return svc.trends(db, today_for_client(today), days)


@router.get("/streaks")
def get_streaks(today: date | None = None, db: Session = Depends(get_db)):
    return svc.streaks(db, today_for_client(today))


@router.get("/monthly-comparison")
def get_monthly_comparison(
    year: int | None = Query(default=None, ge=1900, le=2200),
    today: date | None = None,
    db: Session = Depends(get_db),
):
    target_year = year if year is not None else today_for_client(today).year
    return svc.monthly_comparison(db, target_year)


@router.get("/consistency")
def get_consistency(
    start: date | None = None,
    end: date | None = None,
    today: date | None = None,
    db: Session = Depends(get_db),
):
    if start is None and end is None:
        end = today_for_client(today)
        start = end - timedelta(days=29)
    elif start is None or end is None:
        raise BadRequestError("Provide both 'start' and 'end'")
    return svc.checkin_consistency(db, start, end)
