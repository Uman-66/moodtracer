from app.moods import MOODS

EXPECTED = {
    1: ("Terrible", "#B71C1C"),
    2: ("Very Bad", "#D32F2F"),
    3: ("Bad", "#E64A19"),
    4: ("Low", "#F57C00"),
    5: ("Below Average", "#FBC02D"),
    6: ("Okay", "#DCE775"),
    7: ("Good", "#9CCC65"),
    8: ("Very Good", "#66BB6A"),
    9: ("Excellent", "#2EAD59"),
    10: ("Outstanding", "#087F46"),
}


def test_mood_mapping_is_exact():
    assert len(MOODS) == 10
    for mood in MOODS:
        label, color = EXPECTED[mood["score"]]
        assert mood["label"] == label
        assert mood["color"] == color
    assert len({m["color"] for m in MOODS}) == 10


def test_empty_database_summary(client):
    body = client.get("/api/analytics/summary?today=2026-12-30").json()
    assert body["today"] == "2026-12-30"
    assert body["recorded_today"] is False
    assert body["month_average"] is None
    assert body["year_average"] is None
    assert body["total_recorded_days"] == 0
    assert body["best_day"] is None
    assert body["lowest_day"] is None
    assert body["current_streak"] == 0
    assert body["longest_streak"] == 0
    assert body["last_recorded_date"] is None

    dist = client.get("/api/analytics/distribution").json()
    assert dist["total_recorded_days"] == 0
    assert dist["average"] is None
    assert all(level["count"] == 0 and level["percentage"] == 0 for level in dist["levels"])

    trends = client.get("/api/analytics/trends?days=30&today=2026-12-30").json()
    assert trends["points"] == []
    assert trends["average"] is None


def test_averages_use_only_recorded_days(client, add_entry):
    add_entry("2025-12-31", 2)
    add_entry("2026-11-20", 4)
    add_entry("2026-12-01", 6)
    add_entry("2026-12-15", 9)
    add_entry("2026-12-29", 5)

    body = client.get("/api/analytics/summary?today=2026-12-30").json()
    # December: 6, 9, 5 -> 6.67 (missing days are not zero)
    assert body["month_average"] == 6.67
    # 2026: 4, 6, 9, 5 -> 6.0
    assert body["year_average"] == 6.0
    assert body["total_recorded_days"] == 5


def test_best_and_lowest_days_keep_all_tied_dates(client, add_entry):
    add_entry("2026-12-01", 5)
    add_entry("2026-12-02", 10)
    add_entry("2026-12-03", 2)
    add_entry("2026-12-04", 10)
    add_entry("2026-12-05", 2)

    body = client.get("/api/analytics/summary?today=2026-12-30").json()
    assert body["best_day"]["mood_score"] == 10
    assert body["best_day"]["dates"] == ["2026-12-02", "2026-12-04"]
    assert body["best_day"]["count"] == 2
    assert body["lowest_day"]["mood_score"] == 2
    assert body["lowest_day"]["dates"] == ["2026-12-03", "2026-12-05"]


def test_distribution_counts_and_labels(client, add_entry):
    add_entry("2026-01-01", 3)
    add_entry("2026-01-02", 7)
    add_entry("2026-01-03", 7)
    add_entry("2026-02-01", 10)
    add_entry("2025-06-01", 1)

    year = client.get("/api/analytics/distribution?year=2026").json()
    assert year["total_recorded_days"] == 4
    levels = {level["score"]: level for level in year["levels"]}
    assert levels[7]["count"] == 2 and levels[7]["percentage"] == 50.0
    assert levels[7]["label"] == "Good" and levels[7]["color"] == "#9CCC65"
    assert levels[3]["count"] == 1 and levels[3]["percentage"] == 25.0
    assert levels[10]["color"] == "#087F46"
    assert levels[1]["count"] == 0
    assert year["average"] == 6.75

    ranged = client.get("/api/analytics/distribution?start=2026-01-01&end=2026-01-31").json()
    assert ranged["total_recorded_days"] == 3
    assert ranged["average"] == 5.67

    assert client.get("/api/analytics/distribution?start=2026-02-01&end=2026-01-01").status_code == 400


def test_trends_window(client, add_entry):
    add_entry("2026-12-20", 4)  # outside last 7 days of 2026-12-30
    add_entry("2026-12-24", 6)
    add_entry("2026-12-30", 9)

    week = client.get("/api/analytics/trends?days=7&today=2026-12-30").json()
    assert week["start"] == "2026-12-24"
    assert week["end"] == "2026-12-30"
    assert [p["date"] for p in week["points"]] == ["2026-12-24", "2026-12-30"]
    assert week["average"] == 7.5
    assert week["recorded_days"] == 2
    assert week["highest"] == 9 and week["lowest"] == 6
    assert week["points"][1]["mood_color"] == "#2EAD59"
    assert week["points"][1]["mood_label"] == "Excellent"

    month = client.get("/api/analytics/trends?days=30&today=2026-12-30").json()
    assert month["recorded_days"] == 3
    assert client.get("/api/analytics/trends?days=0").status_code == 422


def test_streaks(client, add_entry):
    # Today 2026-12-30. Consecutive run: 27,28,29,30 = 4 days. Earlier run: 20,21,22 = 3 days.
    for day in ("2026-12-20", "2026-12-21", "2026-12-22", "2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30"):
        add_entry(day, 7)

    body = client.get("/api/analytics/streaks?today=2026-12-30").json()
    assert body["current_streak"] == 4
    assert body["longest_streak"] == 4
    assert body["total_recorded_days"] == 7
    assert body["last_recorded_date"] == "2026-12-30"

    # If today is not recorded yet but yesterday is, the streak is still alive.
    alive = client.get("/api/analytics/streaks?today=2026-12-31").json()
    assert alive["current_streak"] == 4

    # After one missed day the current streak resets, longest stays.
    broken = client.get("/api/analytics/streaks?today=2027-01-01").json()
    assert broken["current_streak"] == 0
    assert broken["longest_streak"] == 4


def test_longest_streak_with_gaps(client, add_entry):
    for day in ("2026-01-01", "2026-01-02", "2026-01-03", "2026-01-10", "2026-01-11"):
        add_entry(day, 6)
    body = client.get("/api/analytics/streaks?today=2026-02-01").json()
    assert body["longest_streak"] == 3
    assert body["current_streak"] == 0


def test_monthly_comparison_and_consistency(client, add_entry):
    add_entry("2026-01-10", 4)
    add_entry("2026-01-20", 8)
    add_entry("2026-03-01", 10)

    months = client.get("/api/analytics/monthly-comparison?year=2026").json()["months"]
    assert len(months) == 12
    assert months[0]["average"] == 6.0 and months[0]["recorded_days"] == 2 and months[0]["total_days"] == 31
    assert months[1]["average"] is None and months[1]["recorded_days"] == 0
    assert months[2]["average"] == 10.0
    assert months[11]["average"] is None

    consistency = client.get("/api/analytics/consistency?start=2026-01-01&end=2026-01-31").json()
    assert consistency["total_days"] == 31
    assert consistency["recorded_days"] == 2
    assert consistency["missing_days"] == 29
    assert consistency["checkin_percentage"] == 6.5

    default = client.get("/api/analytics/consistency?today=2026-12-30").json()
    assert default["total_days"] == 30 and default["end"] == "2026-12-30"
    assert client.get("/api/analytics/consistency?start=2026-01-01").status_code == 400


def test_summary_recorded_today(client, add_entry):
    add_entry("2026-12-30", 8)
    add_entry("2026-12-29", 6)
    body = client.get("/api/analytics/summary?today=2026-12-30").json()
    assert body["recorded_today"] is True
    assert body["current_streak"] == 2
    assert body["month_average"] == 7.0
