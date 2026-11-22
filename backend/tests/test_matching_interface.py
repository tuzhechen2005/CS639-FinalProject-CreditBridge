"""Tests for the matching module's public contract. No model calls."""

import pytest
from pydantic import ValidationError

from app.matching import (
    InvalidMatchInput,
    MatchingUnavailable,
    MatchResult,
    match_course,
)
from app.matching.schema import ModelOutput
from app.matching.service import MAX_SYLLABUS_CHARS
from app.matching.testing import fake_match_result

SYLLABUS = "CSC 142 Intro to Programming in Java. Students write programs using classes and objects."


def test_mock_provider_returns_valid_result(monkeypatch):
    monkeypatch.setenv("MODEL_PROVIDER", "mock")
    result = match_course(SYLLABUS, "comp sci")
    assert isinstance(result, MatchResult)
    assert result.model == "mock"
    assert result.candidates[0].uw_course_id == "COMP SCI 300"


def test_without_mock_reports_unavailable(monkeypatch):
    monkeypatch.delenv("MODEL_PROVIDER", raising=False)
    with pytest.raises(MatchingUnavailable):
        match_course(SYLLABUS, "COMP SCI")


@pytest.mark.parametrize(
    ("syllabus", "department"),
    [("", "COMP SCI"), ("too short", "COMP SCI"), ("x" * (MAX_SYLLABUS_CHARS + 1), "COMP SCI"), (SYLLABUS, "HISTORY")],
    ids=["empty", "too-short", "too-long", "unsupported-department"],
)
def test_invalid_input_rejected_before_model(monkeypatch, syllabus, department):
    monkeypatch.setenv("MODEL_PROVIDER", "mock")
    with pytest.raises(InvalidMatchInput):
        match_course(syllabus, department)


@pytest.mark.parametrize("recommendation", ["equivalent", "elective_credit", "no_match", "insufficient_info"])
def test_fake_results_round_trip_as_json(recommendation):
    result = fake_match_result(recommendation)
    assert MatchResult.model_validate_json(result.model_dump_json()) == result


def test_model_output_rejects_confidence_out_of_range():
    with pytest.raises(ValidationError):
        ModelOutput.model_validate(
            {
                "candidates": [{"uw_course_id": "COMP SCI 300", "confidence": 1.5, "rationale": "x"}],
                "recommendation": "equivalent",
            }
        )


def test_model_output_rejects_unknown_recommendation_and_extra_fields():
    with pytest.raises(ValidationError):
        ModelOutput.model_validate({"recommendation": "approved"})
    with pytest.raises(ValidationError):
        ModelOutput.model_validate({"recommendation": "no_match", "auto_approve": True})


def test_model_output_rejects_more_than_three_candidates():
    cand = {"uw_course_id": "COMP SCI 300", "confidence": 0.5, "rationale": "x"}
    with pytest.raises(ValidationError):
        ModelOutput.model_validate({"candidates": [cand] * 4, "recommendation": "equivalent"})
