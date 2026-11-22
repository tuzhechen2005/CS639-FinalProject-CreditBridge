"""Exceptions `match_course` can raise. The backend maps them as follows:

- `InvalidMatchInput`  -> HTTP 422, show the message to the student.
- `MatchingUnavailable` -> save the request with status `ai_pending`, tell the
  student "Our matching service is busy. Your request was saved and staff can
  still review it." Staff can review it by hand.

Anything else escaping `match_course` is a bug in this module.
"""


class MatchingError(Exception):
    """Base class for every error the matching module raises on purpose."""


class InvalidMatchInput(MatchingError):
    """The syllabus or department cannot be matched (empty, too long, unknown department)."""


class MatchingUnavailable(MatchingError):
    """The model or embedding service timed out or failed after one retry."""
