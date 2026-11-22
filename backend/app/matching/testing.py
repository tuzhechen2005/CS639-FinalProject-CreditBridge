"""Fake results for other parts of the app to test against without a model.

Backend tests can either set ``MODEL_PROVIDER=mock`` or patch
``app.matching.match_course`` to return one of these.
"""

from __future__ import annotations

from .schema import Candidate, MatchResult, Recommendation


def fake_match_result(recommendation: Recommendation = "equivalent") -> MatchResult:
    """A realistic, valid `MatchResult` (an intro Java course vs. COMP SCI 200/300)."""
    if recommendation == "insufficient_info":
        return MatchResult(
            extracted_outcomes=[],
            candidates=[],
            recommendation="insufficient_info",
            missing_information=["learning outcomes or weekly topics", "programming language used"],
            retrieved_course_ids=["COMP SCI 200", "COMP SCI 300"],
            model="mock",
        )
    if recommendation == "no_match":
        return MatchResult(
            extracted_outcomes=["Explain the history of computing"],
            candidates=[],
            recommendation="no_match",
            retrieved_course_ids=["COMP SCI 200"],
            model="mock",
        )
    return MatchResult(
        extracted_outcomes=[
            "Write programs using classes and objects in Java",
            "Use arrays and ArrayLists",
            "Trace and write recursive methods",
        ],
        candidates=[
            Candidate(
                uw_course_id="COMP SCI 300",
                confidence=0.86,
                matched_outcomes=[
                    "Write programs using classes and objects in Java",
                    "Use arrays and ArrayLists",
                    "Trace and write recursive methods",
                ],
                missing_outcomes=["Implement linked lists and iterators"],
                rationale="Covers object-oriented Java and recursion as in CS 300; linked structures are not covered.",
            ),
            Candidate(
                uw_course_id="COMP SCI 200",
                confidence=0.62,
                matched_outcomes=["Use arrays and ArrayLists"],
                missing_outcomes=[],
                rationale="Overlaps the introductory programming outcomes of CS 200 but goes further.",
            ),
        ],
        recommendation=recommendation,
        retrieved_course_ids=["COMP SCI 300", "COMP SCI 200", "COMP SCI 400"],
        model="mock",
    )
