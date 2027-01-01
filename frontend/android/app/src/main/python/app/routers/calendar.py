from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from ..database import get_db
from ..services.calendars import month_calendar, week_calendar, year_calendar

router = APIRouter(prefix="/api/calendar", tags=["calendar"])

MIN_YEAR, MAX_YEAR = 1900, 2200


@router.get("/weekly")
def get_weekly_calendar(
    date: date,
    week_start: str = Query(default="monday", pattern="^(monday|sunday)$"),
    db: Session = Depends(get_db),
):
    return week_calendar(db, date, week_start)


@router.get("/monthly")
def get_monthly_calendar(
    year: int = Query(ge=MIN_YEAR, le=MAX_YEAR),
    month: int = Query(ge=1, le=12),
    week_start: str = Query(default="monday", pattern="^(monday|sunday)$"),
    db: Session = Depends(get_db),
):
    return month_calendar(db, year, month, week_start)


@router.get("/yearly")
def get_yearly_calendar(
    year: int = Query(ge=MIN_YEAR, le=MAX_YEAR),
    db: Session = Depends(get_db),
):
    return year_calendar(db, year)
