"""Integrity checks for the evaluation ground truth in eval/ground_truth/ (no network)."""

import json
from pathlib import Path

REPO = Path(__file__).parents[2]
PAIRS = json.loads((REPO / "eval" / "ground_truth" / "pairs.json").read_text(encoding="utf-8"))["pairs"]
SYLLABI = REPO / "eval" / "ground_truth" / "syllabi"
CATALOG = json.loads(
    (REPO / "backend" / "app" / "matching" / "catalog" / "data" / "comp_sci.json").read_text(encoding="utf-8")
)
CATALOG_IDS = {c["id"] for c in CATALOG["courses"]}
RECOMMENDATIONS = {"equivalent", "elective_credit", "no_match", "insufficient_info"}


def test_at_least_twenty_pairs_with_unique_ids():
    ids = [p["id"] for p in PAIRS]
    assert len(ids) >= 20
    assert len(ids) == len(set(ids))


def test_every_expected_course_is_in_the_catalog():
    missing = {p["id"]: p["expected_uw_course"] for p in PAIRS if p["expected_uw_course"] not in CATALOG_IDS}
    assert not missing


def test_every_pair_has_source_evidence_and_recommendation():
    for pair in PAIRS:
        assert pair["expected_recommendation"] in RECOMMENDATIONS, pair["id"]
        assert pair["evidence"]["url"].startswith("https://"), pair["id"]
        assert pair["evidence"]["quote"], pair["id"]
        assert pair.get("outline_url") or (pair.get("catalog_url") and pair.get("catalog_code")), pair["id"]


def test_every_pair_has_its_syllabus_text():
    for pair in PAIRS:
        text = (SYLLABI / f"{pair['id']}.txt").read_text(encoding="utf-8")
        assert len(text) > 200, pair["id"]
        assert pair["sending_school"] in text, pair["id"]
