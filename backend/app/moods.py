"""Single source of truth for the 10 mood levels."""

from typing import TypedDict


class MoodLevel(TypedDict):
    score: int
    label: str
    color: str
    description: str


MOODS: list[MoodLevel] = [
    {"score": 1, "label": "Terrible", "color": "#B71C1C", "description": "A very hard day"},
    {"score": 2, "label": "Very Bad", "color": "#D32F2F", "description": "Mostly difficult"},
    {"score": 3, "label": "Bad", "color": "#E64A19", "description": "Clearly off"},
    {"score": 4, "label": "Low", "color": "#F57C00", "description": "Below my usual self"},
    {"score": 5, "label": "Below Average", "color": "#FBC02D", "description": "A bit flat"},
    {"score": 6, "label": "Okay", "color": "#DCE775", "description": "Steady and fine"},
    {"score": 7, "label": "Good", "color": "#9CCC65", "description": "A pleasant day"},
    {"score": 8, "label": "Very Good", "color": "#66BB6A", "description": "Bright and uplifting"},
    {"score": 9, "label": "Excellent", "color": "#2EAD59", "description": "A great day"},
    {"score": 10, "label": "Outstanding", "color": "#087F46", "description": "One of the best"},
]

MOOD_BY_SCORE: dict[int, MoodLevel] = {m["score"]: m for m in MOODS}
MOOD_SCORES = range(1, 11)
NEUTRAL_COLOR = "#E5E7EB"


def mood_label(score: int) -> str:
    return MOOD_BY_SCORE[score]["label"]


def mood_color(score: int) -> str:
    return MOOD_BY_SCORE[score]["color"]
