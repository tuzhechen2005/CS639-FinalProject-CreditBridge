"""The output contract of the AI matching module.

`MatchResult` is what `match_course` returns and what the backend stores. The
model is asked to produce `ModelOutput` (the same fields minus the ones the
module fills in itself); the module validates it, runs the output checks, and
wraps it in a `MatchResult`.

Changing a field here changes the API and the screens: agree it with the
backend and frontend owners first (see docs/spec.md, "AI pipeline").
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

Recommendation = Literal["equivalent", "elective_credit", "no_match", "insufficient_info"]
"""What the AI suggests staff do with the request. Never applied automatically."""

MAX_CANDIDATES = 3

MIN_CANDIDATE_CONFIDENCE = 0.3
"""Suggestions below this confidence are not shown: a weak, random-looking match misleads reviewers.
With nothing above it, the answer is an explicit "no matching UW course"."""


class Candidate(BaseModel):
    """One suggested UW–Madison equivalent for the outside course."""

    model_config = ConfigDict(extra="forbid")

    uw_course_id: str = Field(
        description="Catalog id of a UW course, e.g. 'COMP SCI 300'. Must be one of the retrieved candidates."
    )
    confidence: float = Field(ge=0.0, le=1.0, description="How strongly the outcomes overlap, 0 to 1.")
    matched_outcomes: list[str] = Field(
        default_factory=list,
        description="Outcomes from the outside syllabus that the UW course also covers, quoted from the syllabus.",
    )
    missing_outcomes: list[str] = Field(
        default_factory=list,
        description="Outcomes of the UW course that the outside syllabus does not cover.",
    )
    rationale: str = Field(description="One or two sentences a reviewer can read to see why.")


class ModelOutput(BaseModel):
    """Exactly what the model must return (validated as JSON)."""

    model_config = ConfigDict(extra="forbid")

    extracted_outcomes: list[str] = Field(
        default_factory=list, description="Learning outcomes the model found in the outside syllabus."
    )
    candidates: list[Candidate] = Field(
        default_factory=list, max_length=MAX_CANDIDATES, description="Best first, at most three."
    )
    recommendation: Recommendation
    missing_information: list[str] = Field(
        default_factory=list,
        description="For 'insufficient_info': what the student should add (e.g. 'list of weekly topics').",
    )


class MatchResult(ModelOutput):
    """What `match_course` returns to the backend."""

    needs_manual_review: bool = Field(
        default=False,
        description="True when an output check failed; the UI shows 'needs manual review' instead of the suggestion.",
    )
    review_reasons: list[str] = Field(
        default_factory=list, description="Which output checks failed, in plain words, for staff."
    )
    retrieved_course_ids: list[str] = Field(
        default_factory=list, description="UW courses retrieval gave the model, best first (for the audit log)."
    )
    model: str = Field(description="Model id that produced the result, e.g. 'gemini-3.8-flash' or 'mock'.")
