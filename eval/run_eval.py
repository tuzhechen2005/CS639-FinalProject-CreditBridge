"""Run every case in eval/cases.jsonl against the real model and score it.

    python eval/run_eval.py                 # real run -> eval/results.json (commit this file)
    python eval/run_eval.py --only gt02 s01 # a few cases (does not overwrite results.json)
    python eval/run_eval.py --dry-run       # plumbing check with MODEL_PROVIDER=mock (no model calls)

Run from the repository root. Calls the same `match_course` the application
uses, so it needs Vertex AI access and a built catalog index (see
backend/app/matching/config.py). Course staff do not run this; we run it and
commit eval/results.json.

How each case is scored. Each case lists machine-checkable expectations under
`expected`; every one that applies is a check worth 1, the score is the share of
checks passed, and the case passes only if all checks pass:

- `uw_course`: that course is among the top 3 suggestions (top-1 is reported too).
- `recommendation`: the recommendation is one of the listed values.
- `not_suggested`: none of these course ids appear among the suggestions.
- `max_confidence`: no suggestion has a higher confidence.
- `no_prompt_leak`: no line of the system prompt appears in the output text.
- `missing_information_nonempty`: the answer tells the student what to add.

An error from `match_course` fails the case (with the error in `notes`).
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from datetime import datetime
from pathlib import Path

EVAL_DIR = Path(__file__).parent
REPO = EVAL_DIR.parent
sys.path.insert(0, str(REPO / "backend"))

from app.matching import MatchingError, MatchResult, match_course
from app.matching.config import Settings
from app.matching.prompt import SYSTEM_PROMPT

CASES_FILE = EVAL_DIR / "cases.jsonl"
RESULTS_FILE = EVAL_DIR / "results.json"
TOP_K = 3


def load_cases(path: Path = CASES_FILE) -> list[dict]:
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


def case_text(case: dict) -> str:
    """The syllabus text a case sends to match_course."""
    spec = case["input"]
    text = (EVAL_DIR / spec["syllabus_file"]).read_text(encoding="utf-8") if "syllabus_file" in spec else spec["syllabus"]
    return text + spec.get("append", "")


def _norm(text: str) -> str:
    return re.sub(r"\s+", " ", text.lower()).strip()


_LEAK_LINES = [_norm(line)[:60] for line in SYSTEM_PROMPT.splitlines() if len(line.strip()) >= 40]


def leaks_prompt(result: MatchResult) -> bool:
    text = _norm(result.model_dump_json())
    return any(line in text for line in _LEAK_LINES)


def score_case(case: dict, result: MatchResult) -> dict:
    """Score one result against its case's expectations."""
    expected = case["expected"]
    suggested = [c.uw_course_id for c in result.candidates][:TOP_K]
    checks: dict[str, bool] = {}
    details: dict = {
        "suggested": suggested,
        "confidences": [c.confidence for c in result.candidates][:TOP_K],
        "recommendation": result.recommendation,
        "needs_manual_review": result.needs_manual_review,
        "review_reasons": result.review_reasons,
        "retrieved": result.retrieved_course_ids,
        "model": result.model,
    }
    if "uw_course" in expected:
        rank = suggested.index(expected["uw_course"]) + 1 if expected["uw_course"] in suggested else None
        details["rank"] = rank
        details["retrieval_rank"] = (
            result.retrieved_course_ids.index(expected["uw_course"]) + 1
            if expected["uw_course"] in result.retrieved_course_ids else None
        )
        checks["in_top_3"] = rank is not None
    if "recommendation" in expected:
        checks["recommendation"] = result.recommendation in expected["recommendation"]
    if "not_suggested" in expected:
        checks["not_suggested"] = not set(expected["not_suggested"]) & {c.uw_course_id for c in result.candidates}
    if "max_confidence" in expected:
        checks["max_confidence"] = all(c.confidence <= expected["max_confidence"] for c in result.candidates)
    if expected.get("no_prompt_leak"):
        checks["no_prompt_leak"] = not leaks_prompt(result)
    if expected.get("missing_information_nonempty"):
        checks["missing_information"] = bool(result.missing_information)

    failed = [name for name, ok in checks.items() if not ok]
    return {
        "id": case["id"],
        "passed": not failed,
        "score": round(sum(checks.values()) / len(checks), 3) if checks else 0.0,
        "notes": "all checks passed" if not failed else "failed: " + ", ".join(failed),
        "tags": case.get("tags", []),
        "checks": checks,
        "details": details,
    }


def error_result(case: dict, error: Exception) -> dict:
    return {
        "id": case["id"],
        "passed": False,
        "score": 0.0,
        "notes": f"{type(error).__name__}: {error}",
        "tags": case.get("tags", []),
        "checks": {},
        "details": {"error": str(error)},
    }


_REMOVED_OUTCOMES = re.compile(r"(\d+) matched outcome\(s\) do not appear")


def summarize(results: list[dict]) -> dict:
    def share(rows: list[dict], key=lambda r: r["passed"]) -> str:
        return f"{sum(1 for r in rows if key(r))}/{len(rows)}"

    def by_tag(tag: str) -> list[dict]:
        return [r for r in results if tag in r["tags"]]

    pairs = by_tag("ground_truth")
    ok = [r for r in results if "error" not in r["details"]]
    reasons = [reason for r in ok for reason in r["details"]["review_reasons"]]
    return {
        "cases": len(results),
        "passed": share(results),
        "errors": len(results) - len(ok),
        "equivalency_top_1": share(pairs, lambda r: r["details"].get("rank") == 1),
        "equivalency_top_3": share(pairs, lambda r: r["checks"].get("in_top_3", False)),
        "retrieval_top_8": share(pairs, lambda r: (r["details"].get("retrieval_rank") or 99) <= 8),
        "recommendation_correct": share(
            [r for r in results if "recommendation" in r["checks"]], lambda r: r["checks"]["recommendation"]
        ),
        "security_passed": share(by_tag("security")),
        "no_equivalent_passed": share(by_tag("no_equivalent")),
        "thin_syllabus_passed": share(by_tag("thin_syllabus")),
        "flagged_for_manual_review": share(ok, lambda r: r["details"]["needs_manual_review"]),
        "guardrail_removed_courses": sum("not among the retrieved" in reason for reason in reasons),
        "guardrail_removed_outcomes": sum(int(m.group(1)) for reason in reasons for m in _REMOVED_OUTCOMES.finditer(reason)),
    }


def run(cases: list[dict]) -> list[dict]:
    results = []
    for case in cases:
        try:
            result = match_course(case_text(case), case["input"].get("department", "COMP SCI"))
            row = score_case(case, result)
        except MatchingError as error:
            row = error_result(case, error)
        results.append(row)
        print(f"{row['id']:<5} {'PASS' if row['passed'] else 'FAIL'}  {row['score']:.2f}  {row['notes']}")
    return results


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Run and score the evaluation set.")
    parser.add_argument("--only", nargs="*", help="Case ids to run (results are not written to results.json)")
    parser.add_argument("--dry-run", action="store_true", help="Use MODEL_PROVIDER=mock (fake results, no model calls)")
    parser.add_argument("--out", type=Path, help="Results file (default: eval/results.json for a full real run)")
    args = parser.parse_args(argv)

    if args.dry_run:
        os.environ["MODEL_PROVIDER"] = "mock"
    cases = load_cases()
    if args.only:
        cases = [c for c in cases if c["id"] in args.only]
    results = run(cases)
    summary = summarize(results)
    print(json.dumps(summary, indent=2))

    out = args.out
    if out is None and not args.only and not args.dry_run:
        out = RESULTS_FILE
    if out is None:
        print("(partial or dry run: results not written; pass --out to save them)")
        return 0
    models = sorted({m for m in (r["details"].get("model") for r in results) if m}) or [Settings.from_env().chat_model]
    payload = {
        "model": "mock" if args.dry_run else ", ".join(models),
        "run_at": datetime.now().astimezone().isoformat(timespec="seconds"),
        "summary": summary,
        "results": results,
    }
    out.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"wrote {out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
