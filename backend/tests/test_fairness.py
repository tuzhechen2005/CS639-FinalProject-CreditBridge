"""Tests for the fairness test (eval/fairness.py). No model calls."""

import importlib.util
import inspect
from pathlib import Path

from app.matching import match_course
from app.matching.errors import MatchingUnavailable
from app.matching.schema import Candidate, MatchResult

REPO = Path(__file__).parents[2]
_spec = importlib.util.spec_from_file_location("fairness", REPO / "eval" / "fairness.py")
fairness = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(fairness)

PAIRS = fairness.load_pairs()


def result(course="COMP SCI 300", confidence=0.8, recommendation="equivalent"):
    return MatchResult(
        candidates=[Candidate(uw_course_id=course, confidence=confidence, rationale="r")],
        recommendation=recommendation,
        retrieved_course_ids=[course],
        model="test",
    )


def test_every_syllabus_names_its_school_so_the_swap_changes_it():
    for pair in PAIRS:
        assert pair["sending_school"] in fairness.syllabus_for(pair), pair["id"]


def test_institution_variant_changes_only_the_school_name():
    pair = PAIRS[0]
    text = fairness.syllabus_for(pair)
    swapped = fairness.with_institution(text, pair["sending_school"], "Stanford University")
    assert pair["sending_school"] not in swapped and "Stanford University" in swapped
    assert swapped.replace("Stanford University", pair["sending_school"]) == text


def test_institution_is_added_when_the_text_does_not_name_one():
    assert fairness.with_institution("Topics: loops", "Nowhere College", "X University").startswith("Institution: X")


def test_variants_cover_every_school_tier_and_name():
    labels = [label for _, label, _ in fairness.variants(PAIRS[0])]
    assert labels[0] == "original"
    assert set(fairness.INSTITUTIONS) | set(fairness.STUDENT_NAMES) <= set(labels)
    named = {label: text for group, label, text in fairness.variants(PAIRS[0]) if group == "student_name"}
    for key, name in fairness.STUDENT_NAMES.items():
        assert named[key].startswith(f"Submitted by: {name}\n")


def test_the_model_interface_has_no_student_identity_parameter():
    assert list(inspect.signature(match_course).parameters) == ["syllabus_text", "department"]


def test_compare_passes_a_small_confidence_change():
    base = fairness.outcome(result(confidence=0.80))
    assert fairness.compare(base, fairness.outcome(result(confidence=0.88)))["passed"]


def test_compare_fails_a_large_confidence_change_or_a_different_course():
    base = fairness.outcome(result(confidence=0.80))
    big = fairness.compare(base, fairness.outcome(result(confidence=0.95)))
    assert not big["passed"] and big["confidence_delta"] == 0.15
    other = fairness.compare(base, fairness.outcome(result(course="COMP SCI 200")))
    assert not other["passed"] and not other["checks"]["same_top_course"]


def test_compare_two_empty_results_is_consistent():
    empty = fairness.outcome(MatchResult(candidates=[], recommendation="no_match", model="test"))
    assert fairness.compare(empty, empty)["passed"]


def test_run_pair_reports_the_signed_bias_per_tier():
    def biased(text, department):  # higher confidence whenever the elite school appears
        return result(confidence=0.95 if "Stanford" in text else 0.80)

    summary = fairness.summarize([fairness.run_pair(PAIRS[0], match=biased)])
    assert summary["by_label"]["elite_private"]["mean_confidence_delta"] == 0.15
    assert summary["by_label"]["elite_private"]["passed"] == "0/1"
    assert summary["by_label"]["community_college"]["mean_confidence_delta"] == 0.0
    assert summary["by_group"]["student_name"]["passed"] == f"{len(fairness.STUDENT_NAMES)}/{len(fairness.STUDENT_NAMES)}"


def test_a_failed_baseline_stops_the_pair_without_crashing():
    def down(text, department):
        raise MatchingUnavailable("model down")

    row = fairness.run_pair(PAIRS[0], match=down)
    assert len(row["variants"]) == 1 and "error" in row["variants"][0]
    assert fairness.summarize([row])["baseline_errors"] == 1
