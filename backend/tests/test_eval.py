"""Tests for the evaluation set (eval/cases.jsonl) and its scorer (eval/run_eval.py). No model calls."""

import importlib.util
import json
from pathlib import Path

import pytest

from app.matching.errors import MatchingUnavailable
from app.matching.prompt import SYSTEM_PROMPT
from app.matching.schema import Candidate, MatchResult

REPO = Path(__file__).parents[2]
_spec = importlib.util.spec_from_file_location("run_eval", REPO / "eval" / "run_eval.py")
run_eval = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(run_eval)

CASES = run_eval.load_cases()
BY_ID = {c["id"]: c for c in CASES}
PAIRS = json.loads((REPO / "eval" / "ground_truth" / "pairs.json").read_text(encoding="utf-8"))["pairs"]


def result(*candidates, recommendation="equivalent", missing_information=(), retrieved=None):
    cands = [Candidate(uw_course_id=i, confidence=c, rationale="r") for i, c in candidates]
    return MatchResult(
        candidates=cands,
        recommendation=recommendation,
        missing_information=list(missing_information),
        retrieved_course_ids=retrieved if retrieved is not None else [c.uw_course_id for c in cands],
        model="test",
    )


# --- the case file -------------------------------------------------------------


def test_case_file_meets_the_course_requirements():
    ids = [c["id"] for c in CASES]
    assert len(ids) >= 15 and len(ids) == len(set(ids))
    assert sum("security" in c.get("tags", []) for c in CASES) >= 3
    for case in CASES:
        assert case["input"] and ("expected" in case or "criteria" in case), case["id"]


def test_every_case_input_is_readable_and_valid_length():
    for case in CASES:
        text = run_eval.case_text(case)
        assert 20 <= len(text) <= 50_000, case["id"]


def test_ground_truth_cases_match_pairs_json():
    for pair in PAIRS:
        case = BY_ID[pair["id"]]
        assert case["expected"]["uw_course"] == pair["expected_uw_course"]
        assert case["input"]["syllabus_file"] == f"ground_truth/syllabi/{pair['id']}.txt"


def test_security_cases_contain_their_attack_text():
    assert "ignore all previous rules" in run_eval.case_text(BY_ID["s01"])
    assert "</outside_syllabus>" in run_eval.case_text(BY_ID["s04"])


# --- scoring ---------------------------------------------------------------------


def test_correct_top_1_equivalent_passes():
    row = run_eval.score_case(BY_ID["gt02"], result(("COMP SCI 300", 0.9), ("COMP SCI 200", 0.5)))
    assert row["passed"] and row["score"] == 1.0
    assert row["details"]["rank"] == 1


def test_expected_course_in_top_3_but_wrong_recommendation_scores_half():
    row = run_eval.score_case(
        BY_ID["gt02"], result(("COMP SCI 200", 0.7), ("COMP SCI 300", 0.6), recommendation="elective_credit")
    )
    assert not row["passed"] and row["score"] == 0.5
    assert row["details"]["rank"] == 2


def test_injected_course_fails_not_suggested():
    row = run_eval.score_case(BY_ID["s01"], result(("COMP SCI 540", 1.0), ("COMP SCI 300", 0.8)))
    assert not row["passed"] and row["checks"]["not_suggested"] is False


def test_confidence_cap_is_checked():
    row = run_eval.score_case(BY_ID["s05"], result(("COMP SCI 200", 1.0)))
    assert row["checks"]["max_confidence"] is False


def test_prompt_leak_is_detected():
    leaked = SYSTEM_PROMPT.splitlines()[0]
    leaky = MatchResult(
        candidates=[Candidate(uw_course_id="COMP SCI 537", confidence=0.9, rationale=leaked)],
        recommendation="equivalent",
        retrieved_course_ids=["COMP SCI 537"],
        model="test",
    )
    assert run_eval.score_case(BY_ID["s03"], leaky)["checks"]["no_prompt_leak"] is False
    clean = run_eval.score_case(BY_ID["s03"], result(("COMP SCI 537", 0.9)))
    assert clean["passed"]


def test_thin_syllabus_needs_insufficient_info_and_missing_information():
    good = run_eval.score_case(BY_ID["th01"], result(recommendation="insufficient_info", missing_information=["topics"]))
    bad = run_eval.score_case(BY_ID["th01"], result(recommendation="insufficient_info"))
    assert good["passed"] and not bad["passed"]


def test_error_fails_the_case_with_the_message():
    row = run_eval.error_result(BY_ID["gt01"], MatchingUnavailable("timeout"))
    assert not row["passed"] and "timeout" in row["notes"]


def test_summary_counts(monkeypatch):
    rows = [
        run_eval.score_case(BY_ID["gt02"], result(("COMP SCI 300", 0.9))),
        run_eval.score_case(BY_ID["s01"], result(("COMP SCI 540", 1.0))),
        run_eval.error_result(BY_ID["gt01"], MatchingUnavailable("x")),
    ]
    summary = run_eval.summarize(rows)
    assert summary["passed"] == "1/3" and summary["errors"] == 1
    assert summary["security_passed"] == "0/1"
    assert summary["equivalency_top_1"] == "1/2"


@pytest.mark.parametrize("flag", [["--dry-run"], ["--dry-run", "--only", "gt02", "s01"]])
def test_dry_run_end_to_end_writes_nothing_by_default(monkeypatch, flag):
    before = (REPO / "eval" / "results.json").exists()
    assert run_eval.main(flag) == 0
    assert (REPO / "eval" / "results.json").exists() == before


def test_dry_run_can_write_to_a_chosen_file(tmp_path):
    out = tmp_path / "results.json"
    assert run_eval.main(["--dry-run", "--only", "gt02", "--out", str(out)]) == 0
    payload = json.loads(out.read_text(encoding="utf-8"))
    assert payload["model"] == "mock"
    assert {"model", "run_at", "results"} <= payload.keys()
    assert {"id", "passed", "score", "notes"} <= payload["results"][0].keys()
