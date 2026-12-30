from datetime import date


def test_weekly_calendar_monday_start(client, add_entry):
    # 2026-12-30 is a Wednesday. Week must run Mon 28 Dec -> Sun 3 Jan.
    add_entry("2026-12-28", 6, notes="start of week")
    add_entry("2026-12-30", 9, title="Great Wednesday")

    body = client.get("/api/calendar/weekly?date=2026-12-30").json()
    assert body["start_date"] == "2026-12-28"
    assert body["end_date"] == "2027-01-03"
    assert len(body["days"]) == 7
    assert [d["date"] for d in body["days"]] == [
        "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03",
    ]
    assert [d["weekday"] for d in body["days"]] == [0, 1, 2, 3, 4, 5, 6]

    monday = body["days"][0]
    assert monday["mood_score"] == 6 and monday["mood_color"] == "#DCE775" and monday["has_notes"] is True
    tuesday = body["days"][1]
    assert tuesday["has_entry"] is False and tuesday["mood_score"] is None and tuesday["mood_color"] is None
    wednesday = body["days"][2]
    assert wednesday["mood_color"] == "#2EAD59" and wednesday["has_title"] is True

    stats = body["stats"]
    assert stats["average"] == 7.5
    assert stats["highest"]["mood_score"] == 9 and stats["highest"]["dates"] == ["2026-12-30"]
    assert stats["lowest"]["mood_score"] == 6 and stats["lowest"]["dates"] == ["2026-12-28"]
    assert stats["recorded_days"] == 2
    assert stats["missing_days"] == 5
    dist = {level["score"]: level["count"] for level in stats["distribution"]}
    assert dist[6] == 1 and dist[9] == 1 and sum(dist.values()) == 2


def test_weekly_sunday_start_and_empty_week(client):
    body = client.get("/api/calendar/weekly?date=2026-12-30&week_start=sunday").json()
    assert body["start_date"] == "2026-12-27"
    assert body["end_date"] == "2027-01-02"
    assert body["stats"]["average"] is None
    assert body["stats"]["highest"] is None and body["stats"]["lowest"] is None
    assert body["stats"]["recorded_days"] == 0
    assert all(d["has_entry"] is False for d in body["days"])
    assert client.get("/api/calendar/weekly?date=2026-12-30&week_start=friday").status_code == 422


def test_monthly_calendar_december_2026(client, add_entry):
    add_entry("2026-12-01", 5)
    add_entry("2026-12-15", 10)
    add_entry("2026-12-31", 4)

    body = client.get("/api/calendar/monthly?year=2026&month=12").json()
    assert body["days_in_month"] == 31
    assert body["first_weekday"] == 1  # 1 Dec 2026 is a Tuesday
    assert body["leading_blanks"] == 1  # Monday-first grid: one blank before Tuesday
    assert len(body["days"]) == 31
    assert body["days"][0]["date"] == "2026-12-01"
    assert body["days"][-1]["date"] == "2026-12-31"
    assert body["days"][14]["mood_score"] == 10 and body["days"][14]["mood_color"] == "#087F46"
    assert body["days"][1]["has_entry"] is False

    stats = body["stats"]
    assert stats["recorded_days"] == 3
    assert stats["missing_days"] == 28
    assert stats["average"] == 6.33
    assert stats["highest"]["mood_score"] == 10
    assert stats["lowest"]["mood_score"] == 4
    assert len(stats["distribution"]) == 10
    assert sum(level["count"] for level in stats["distribution"]) == 3

    sunday = client.get("/api/calendar/monthly?year=2026&month=12&week_start=sunday").json()
    assert sunday["leading_blanks"] == 2


def test_monthly_calendar_leap_year_february(client):
    leap = client.get("/api/calendar/monthly?year=2024&month=2").json()
    assert leap["days_in_month"] == 29
    assert len(leap["days"]) == 29
    assert leap["days"][-1]["date"] == "2024-02-29"
    assert leap["first_weekday"] == 3  # Thursday

    common = client.get("/api/calendar/monthly?year=2025&month=2").json()
    assert common["days_in_month"] == 28
    assert common["days"][-1]["date"] == "2025-02-28"


def test_monthly_calendar_validation(client):
    assert client.get("/api/calendar/monthly?year=2026&month=13").status_code == 422
    assert client.get("/api/calendar/monthly?year=2026&month=0").status_code == 422
    assert client.get("/api/calendar/monthly?year=2026").status_code == 422
    assert client.get("/api/calendar/monthly?year=1800&month=1").status_code == 422


def test_yearly_calendar_common_and_leap_years(client, add_entry):
    add_entry("2024-02-29", 8)
    add_entry("2026-12-30", 9)

    leap = client.get("/api/calendar/yearly?year=2024").json()
    assert leap["is_leap_year"] is True
    assert leap["total_days"] == 366
    assert len(leap["months"]) == 12
    assert sum(len(m["days"]) for m in leap["months"]) == 366
    assert leap["months"][1]["days_in_month"] == 29
    assert leap["stats"]["recorded_days"] == 1
    assert leap["stats"]["average"] == 8
    assert leap["stats"]["monthly_averages"][1]["average"] == 8
    assert leap["stats"]["monthly_averages"][0]["average"] is None
    assert leap["stats"]["recorded_days"] == 1
    assert sum(level["count"] for level in leap["stats"]["distribution"]) == 1

    common = client.get("/api/calendar/yearly?year=2026").json()
    assert common["is_leap_year"] is False
    assert common["total_days"] == 365
    assert sum(len(m["days"]) for m in common["months"]) == 365
    assert common["months"][1]["days_in_month"] == 28
    assert common["stats"]["recorded_days"] == 1
    dec = common["months"][11]
    assert dec["days"][29]["date"] == "2026-12-30"
    assert dec["days"][29]["mood_score"] == 9
    assert dec["leading_blanks"] == date(2026, 12, 1).weekday()
    assert common["stats"]["monthly_averages"][11]["average"] == 9

    empty = client.get("/api/calendar/yearly?year=2023").json()
    assert empty["stats"]["average"] is None
    assert empty["stats"]["recorded_days"] == 0
    assert empty["stats"]["highest"] is None


def test_weekly_and_monthly_consistency_for_year_boundary(client, add_entry):
    add_entry("2026-12-31", 7)
    add_entry("2027-01-01", 8)
    week = client.get("/api/calendar/weekly?date=2027-01-01").json()
    assert [d["date"] for d in week["days"] if d["has_entry"]] == ["2026-12-31", "2027-01-01"]
    assert week["stats"]["average"] == 7.5
