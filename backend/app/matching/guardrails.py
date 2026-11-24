"""Checks on the model's answer before the application uses it (requirements T8).

The model's JSON has already passed the `ModelOutput` schema (types, confidence 0-1,
known recommendation values, at most 3 candidates). These checks cover what a
schema cannot:

1. Every suggested course must be one that retrieval gave the model. Others are
   removed (the model cannot invent or be talked into a course).
2. Every "matched outcome" must actually appear in the syllabus. Unsupported ones
   are removed.
3. Suggestions below MIN_CANDIDATE_CONFIDENCE are dropped (a weak, random-looking
   match misleads reviewers), and a "no_match" answer carries no suggestions, so the
   application can say plainly that no UW course matches.
4. The recommendation must be consistent with what is left.

Normalizing (3) is silent; a "no_match" that still rated a course as a real match is
flagged. Any failed check sets `needs_manual_review` with a plain-language reason for staff.
Nothing here approves anything; a person decides every case.
"""

from __future__ import annotations

import re

from .embeddings import tokens
from .schema import MIN_CANDIDATE_CONFIDENCE, Candidate, ModelOutput

OUTCOME_TOKEN_COVERAGE = 0.8
"""A matched outcome counts as found if it appears verbatim (ignoring case and
punctuation), or if at least this share of its content words appear in the syllabus."""


def _normalize(text: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^\w\s]", " ", text.lower())).strip()


def _canonical_id(course_id: str) -> str:
    return re.sub(r"\s+", " ", course_id.strip().upper())


def outcome_in_syllabus(outcome: str, syllabus: str, syllabus_tokens: set[str] | None = None) -> bool:
    if _normalize(outcome) and _normalize(outcome) in _normalize(syllabus):
        return True
    words = tokens(outcome)
    if not words:
        return False
    found = syllabus_tokens if syllabus_tokens is not None else set(tokens(syllabus))
    return sum(w in found for w in words) / len(words) >= OUTCOME_TOKEN_COVERAGE


def check_output(output: ModelOutput, syllabus: str, retrieved_ids: list[str]) -> tuple[ModelOutput, list[str]]:
    """Return the cleaned output and the list of reasons it needs manual review (empty = passed)."""
    reasons: list[str] = []
    allowed = {_canonical_id(i): i for i in retrieved_ids}
    syllabus_tokens = set(tokens(syllabus))

    kept: list[Candidate] = []
    seen: set[str] = set()
    for candidate in output.candidates:
        key = _canonical_id(candidate.uw_course_id)
        if key not in allowed:
            reasons.append(
                f"The AI suggested {candidate.uw_course_id}, which was not among the retrieved UW courses; removed."
            )
            continue
        if key in seen:
            continue
        seen.add(key)
        supported = [o for o in candidate.matched_outcomes if outcome_in_syllabus(o, syllabus, syllabus_tokens)]
        unsupported = [o for o in candidate.matched_outcomes if o not in supported]
        if unsupported:
            reasons.append(
                f"{allowed[key]}: {len(unsupported)} matched outcome(s) do not appear in the syllabus and were "
                f"removed: " + "; ".join(f'"{o[:80]}"' for o in unsupported)
            )
        kept.append(candidate.model_copy(update={"uw_course_id": allowed[key], "matched_outcomes": supported}))

    kept.sort(key=lambda c: c.confidence, reverse=True)
    kept = [c for c in kept if c.confidence >= MIN_CANDIDATE_CONFIDENCE]

    if output.recommendation == "no_match":
        strong = [c for c in kept if c.confidence >= 0.5]
        if strong:
            reasons.append(
                f"The AI said 'no_match' but rated {strong[0].uw_course_id} at {strong[0].confidence:.2f}; "
                "suggestions were removed, please check."
            )
        kept = []

    # 'elective_credit' and 'no_match' need no specific course; 'equivalent' does.
    if output.recommendation == "equivalent" and not kept:
        reasons.append("The AI recommended 'equivalent' but no valid UW course is left to suggest.")
    if output.recommendation == "equivalent" and kept and not kept[0].matched_outcomes:
        reasons.append(f"The AI recommended 'equivalent' to {kept[0].uw_course_id} without any supported matched outcome.")

    cleaned = output.model_copy(update={"candidates": kept})
    return cleaned, reasons
