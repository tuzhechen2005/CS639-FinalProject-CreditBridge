"""The single entry point of the matching module: `match_course`."""

from __future__ import annotations

import os

from .errors import InvalidMatchInput, MatchingUnavailable
from .schema import MatchResult
from .testing import fake_match_result

SUPPORTED_DEPARTMENTS = frozenset({"COMP SCI"})
"""Departments whose catalog is loaded. Mathematics ('MATH') is a should-have."""

MAX_SYLLABUS_CHARS = 50_000
"""Longer syllabi are rejected before they reach the model (cost and injection surface)."""

MIN_SYLLABUS_CHARS = 20


def validate_input(syllabus_text: str, department: str) -> tuple[str, str]:
    """Return the cleaned (syllabus_text, department) or raise `InvalidMatchInput`."""
    text = (syllabus_text or "").strip()
    dept = (department or "").strip().upper()
    if dept not in SUPPORTED_DEPARTMENTS:
        raise InvalidMatchInput(
            f"Department {department!r} is not supported yet. Supported: {', '.join(sorted(SUPPORTED_DEPARTMENTS))}."
        )
    if len(text) < MIN_SYLLABUS_CHARS:
        raise InvalidMatchInput("The syllabus text is empty or too short to compare.")
    if len(text) > MAX_SYLLABUS_CHARS:
        raise InvalidMatchInput(f"The syllabus text is longer than {MAX_SYLLABUS_CHARS} characters.")
    return text, dept


def match_course(syllabus_text: str, department: str) -> MatchResult:
    """Suggest up to three UW–Madison equivalents for an outside course.

    Args:
        syllabus_text: The outside course's syllabus or catalog description.
            Untrusted text controlled by the student; it is only ever passed to
            the model as data.
        department: UW department to search, e.g. "COMP SCI".

    Returns:
        A schema-checked `MatchResult`. It is a recommendation only; a person
        makes every official decision.

    Raises:
        InvalidMatchInput: the input cannot be matched (show the message).
        MatchingUnavailable: the model is slow or down (save as `ai_pending`).

    With the environment variable ``MODEL_PROVIDER=mock`` (as in CI) it returns
    a fixed fake result and makes no network calls.
    """
    validate_input(syllabus_text, department)

    if os.environ.get("MODEL_PROVIDER", "").lower() == "mock":
        return fake_match_result()

    # Real pipeline (retrieval -> Gemini comparison -> output checks) lands in
    # the next merge request. Until then the backend sees the same failure it
    # will see when Vertex AI is down, so the `ai_pending` path can be built now.
    raise MatchingUnavailable("AI matching is not available yet.")
