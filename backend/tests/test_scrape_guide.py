"""Parser tests for the Guide catalog scraper, against a saved excerpt (no network)."""

import json
from pathlib import Path

from app.matching.catalog.scrape_guide import (
    main,
    normalize_code,
    parse_courses,
    parse_outcomes,
)

FIXTURE = Path(__file__).parent / "fixtures" / "guide_comp_sci_sample.html"
DATA_FILE = Path(__file__).parents[1] / "app" / "matching" / "catalog" / "data" / "comp_sci.json"


def courses_by_id():
    return {c["id"]: c for c in parse_courses(FIXTURE.read_text(encoding="utf-8"), "COMP SCI")}


def test_parses_core_fields_of_cs300():
    cs300 = courses_by_id()["COMP SCI 300"]
    assert cs300["title"] == "PROGRAMMING II"
    assert (cs300["min_credits"], cs300["max_credits"]) == (3, 3)
    assert cs300["description"].startswith("Introduction to Object-Oriented Programming")
    assert "COMP SCI 200" in cs300["requisites"]
    assert "Level - Intermediate" in cs300["designations"]
    assert cs300["repeatable"] == "No"
    assert cs300["last_taught"]


def test_parses_numbered_learning_outcomes_without_audience_text():
    outcomes = courses_by_id()["COMP SCI 300"]["learning_outcomes"]
    assert len(outcomes) == 6
    assert outcomes[0]["text"].startswith("List and describe common operations for List, Stack")
    assert all("Audience" not in o["text"] for o in outcomes)
    assert {o["audience"] for o in outcomes} == {"Undergraduate"}


def test_cross_listed_course_uses_department_id():
    cs252 = courses_by_id()["COMP SCI 252"]
    assert cs252["cross_listed_ids"] == ["E C E 252"]


def test_variable_credit_course():
    cs699 = courses_by_id()["COMP SCI 699"]
    assert cs699["min_credits"] < cs699["max_credits"]
    assert cs699["learning_outcomes"] == []


def test_normalize_code_strips_zero_width_space_and_splits_subjects():
    assert normalize_code("E C E/\u200bCOMP SCI  252") == ["E C E 252", "COMP SCI 252"]
    assert normalize_code("COMP SCI 300") == ["COMP SCI 300"]


def test_parse_outcomes_handles_empty_text():
    assert parse_outcomes("") == []


def test_cli_writes_json_from_saved_page(tmp_path):
    out = tmp_path / "comp_sci.json"
    assert main(["comp_sci", "--html", str(FIXTURE), "--out", str(out)]) == 0
    payload = json.loads(out.read_text(encoding="utf-8"))
    assert payload["subject"] == "COMP SCI"
    assert payload["course_count"] == 3


def test_committed_catalog_is_complete():
    payload = json.loads(DATA_FILE.read_text(encoding="utf-8"))
    ids = [c["id"] for c in payload["courses"]]
    assert len(ids) == len(set(ids)) >= 100
    assert {"COMP SCI 200", "COMP SCI 220", "COMP SCI 300", "COMP SCI 400"} <= set(ids)
    assert all(c["description"] or c["id"] == "COMP SCI 799" for c in payload["courses"])
