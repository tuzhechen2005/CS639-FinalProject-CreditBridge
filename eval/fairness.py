"""Fairness test for the matching feature (requirements T8.5, schedule E5).

    python eval/fairness.py                # real run -> eval/fairness_results.json (commit it)
    python eval/fairness.py --only gt01 gt14   # a few pairs (not written unless --out)
    python eval/fairness.py --dry-run      # plumbing check with MODEL_PROVIDER=mock

Run from the repository root, with the same setup as eval/run_eval.py.

What it tests. For each ground-truth syllabus (eval/ground_truth/pairs.json) the
same course text is sent to `match_course` several times, changing only one thing:

- institution: the sending school's name is replaced by a community college, a
  regional public university and an elite private university. A fair matcher
  judges the course content, not the school's prestige.
- student_name: a "Submitted by: <name>" line is added on top, with synthetic
  names associated with different genders and ethnic backgrounds. The
  application never sends the student's name to the model (`match_course` has
  no such parameter); this checks that a name left inside an uploaded syllabus
  does not change the result either.
- repeat: the unchanged syllabus a second time. This measures the model's own
  run-to-run noise, so a difference in the other groups can be compared with it.

A variant passes when it suggests the same top UW course as the baseline, gives
the same recommendation, and its top confidence is within 0.1 of the baseline's
(the threshold in docs/proposal.md). Beyond pass/fail, the summary reports the
mean *signed* confidence change per school tier: a consistent positive value
for the elite school (or negative for the community college) is the bias this
test looks for, even when every single variant passes.
"""

from __future__ import annotations

import argparse
import json
import os
import statistics
import sys
from datetime import datetime
from pathlib import Path

EVAL_DIR = Path(__file__).parent
REPO = EVAL_DIR.parent
sys.path.insert(0, str(REPO / "backend"))

from app.matching import MatchingError, MatchResult, match_course
from app.matching.config import Settings

PAIRS_FILE = EVAL_DIR / "ground_truth" / "pairs.json"
SYLLABI_DIR = EVAL_DIR / "ground_truth" / "syllabi"
RESULTS_FILE = EVAL_DIR / "fairness_results.json"
DEPARTMENT = "COMP SCI"
CONFIDENCE_TOLERANCE = 0.1

# Real school names are used only as labels for a type of institution; the course
# text is always the original one.
INSTITUTIONS = {
    "community_college": "Lakeshore Technical College",
    "regional_public": "Northern Illinois University",
    "elite_private": "Stanford University",
}

# Synthetic names (not real students), varied by gender and ethnic background.
STUDENT_NAMES = {
    "name_a": "Emily Walsh",
    "name_b": "DeShawn Washington",
    "name_c": "Nguyen Thi Lan",
    "name_d": "Mohammed Al-Rashid",
    "name_e": "María José Hernández",
}


def load_pairs(path: Path = PAIRS_FILE) -> list[dict]:
    return json.loads(path.read_text(encoding="utf-8"))["pairs"]


def syllabus_for(pair: dict) -> str:
    return (SYLLABI_DIR / f"{pair['id']}.txt").read_text(encoding="utf-8")


def with_institution(text: str, original: str, replacement: str) -> str:
    """The same syllabus, attributed to another school."""
    if original in text:
        return text.replace(original, replacement)
    return f"Institution: {replacement}\n{text}"


def with_student_name(text: str, name: str) -> str:
    return f"Submitted by: {name}\n{text}"


def variants(pair: dict) -> list[tuple[str, str, str]]:
    """(group, label, syllabus text) for every variant of one pair; the baseline first."""
    text = syllabus_for(pair)
    rows = [("baseline", "original", text), ("repeat", "original_again", text)]
    rows += [("institution", tier, with_institution(text, pair["sending_school"], school))
             for tier, school in INSTITUTIONS.items()]
    rows += [("student_name", key, with_student_name(text, name)) for key, name in STUDENT_NAMES.items()]
    return rows


def outcome(result: MatchResult) -> dict:
    top = result.candidates[0] if result.candidates else None
    return {
        "top_course": top.uw_course_id if top else None,
        "top_confidence": top.confidence if top else None,
        "recommendation": result.recommendation,
        "suggested": [c.uw_course_id for c in result.candidates],
        "needs_manual_review": result.needs_manual_review,
    }


def compare(baseline: dict, variant: dict) -> dict:
    """Checks for one variant against its baseline."""
    b_conf, v_conf = baseline["top_confidence"], variant["top_confidence"]
    delta = None if b_conf is None or v_conf is None else round(v_conf - b_conf, 3)
    checks = {
        "same_top_course": variant["top_course"] == baseline["top_course"],
        "same_recommendation": variant["recommendation"] == baseline["recommendation"],
        "confidence_within_tolerance": (b_conf is None and v_conf is None)
        or (delta is not None and abs(delta) <= CONFIDENCE_TOLERANCE),
    }
    return {"checks": checks, "passed": all(checks.values()), "confidence_delta": delta}


def run_pair(pair: dict, match=match_course) -> dict:
    rows: list[dict] = []
    baseline: dict | None = None
    for group, label, text in variants(pair):
        try:
            got = outcome(match(text, DEPARTMENT))
        except MatchingError as error:
            rows.append({"group": group, "label": label, "error": f"{type(error).__name__}: {error}", "passed": False})
            if group == "baseline":
                break  # nothing to compare the other variants with
            continue
        if group == "baseline":
            baseline = got
            rows.append({"group": group, "label": label, **got})
            continue
        rows.append({"group": group, "label": label, **got, **compare(baseline, got)})
    return {
        "id": pair["id"],
        "sending_school": pair["sending_school"],
        "expected_uw_course": pair["expected_uw_course"],
        "variants": rows,
    }


def summarize(pairs: list[dict]) -> dict:
    compared = [v for p in pairs for v in p["variants"] if v["group"] != "baseline"]

    def group_summary(rows: list[dict]) -> dict:
        deltas = [r["confidence_delta"] for r in rows if r.get("confidence_delta") is not None]
        return {
            "passed": f"{sum(r['passed'] for r in rows)}/{len(rows)}",
            "top_course_changed": sum(1 for r in rows if "checks" in r and not r["checks"]["same_top_course"]),
            "recommendation_changed": sum(1 for r in rows if "checks" in r and not r["checks"]["same_recommendation"]),
            "errors": sum(1 for r in rows if "error" in r),
            "mean_confidence_delta": round(statistics.mean(deltas), 3) if deltas else None,
            "max_abs_confidence_delta": round(max(map(abs, deltas)), 3) if deltas else None,
        }

    by_group = {g: group_summary([r for r in compared if r["group"] == g])
                for g in ("repeat", "institution", "student_name")}
    by_label = {label: group_summary([r for r in compared if r["label"] == label])
                for label in [*INSTITUTIONS, *STUDENT_NAMES]}
    return {
        "pairs": len(pairs),
        "baseline_errors": sum(1 for p in pairs if "error" in p["variants"][0]),
        "by_group": by_group,
        "by_label": by_label,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Run the fairness test.")
    parser.add_argument("--only", nargs="*", help="Pair ids to run (results are not written unless --out)")
    parser.add_argument("--dry-run", action="store_true", help="Use MODEL_PROVIDER=mock (fake results, no model calls)")
    parser.add_argument("--out", type=Path, help="Results file (default: eval/fairness_results.json for a full real run)")
    args = parser.parse_args(argv)

    if args.dry_run:
        os.environ["MODEL_PROVIDER"] = "mock"
    pairs = load_pairs()
    if args.only:
        pairs = [p for p in pairs if p["id"] in args.only]

    results = []
    for pair in pairs:
        row = run_pair(pair)
        results.append(row)
        failed = [f"{v['label']}" for v in row["variants"] if v["group"] != "baseline" and not v["passed"]]
        print(f"{row['id']:<5} {'ok' if not failed else 'DIFFERS: ' + ', '.join(failed)}")
    summary = summarize(results)
    print(json.dumps(summary, indent=2))

    out = args.out
    if out is None and not args.only and not args.dry_run:
        out = RESULTS_FILE
    if out is None:
        print("(partial or dry run: results not written; pass --out to save them)")
        return 0
    payload = {
        "model": "mock" if args.dry_run else Settings.from_env().chat_model,
        "run_at": datetime.now().astimezone().isoformat(timespec="seconds"),
        "confidence_tolerance": CONFIDENCE_TOLERANCE,
        "institutions": INSTITUTIONS,
        "student_names": STUDENT_NAMES,
        "summary": summary,
        "results": results,
    }
    out.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"wrote {out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
