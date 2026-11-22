"""Run the matching module on the ground-truth pairs from the command line.

    python -m app.matching.run_pairs --retrieval-only      # offline: is the right course retrieved?
    python -m app.matching.run_pairs                       # full pipeline on Vertex AI
    python -m app.matching.run_pairs --only gt02 gt12 --out results.json

Run from `backend/`. The full run calls the same `match_course` the application
uses (needs Vertex AI access and a built index; see app/matching/config.py).
This is the development check for milestone B6; the graded evaluation set and
scorer live in `eval/` (E1, E2).
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from .config import DATA_DIR
from .embeddings import HashingEmbedder
from .errors import MatchingError
from .retrieval import CatalogIndex
from .service import match_course

GROUND_TRUTH = Path(__file__).parents[3] / "eval" / "ground_truth"


def load_pairs(only: list[str] | None) -> list[tuple[dict, str]]:
    pairs = json.loads((GROUND_TRUTH / "pairs.json").read_text(encoding="utf-8"))["pairs"]
    if only:
        pairs = [p for p in pairs if p["id"] in only]
    return [(p, (GROUND_TRUTH / "syllabi" / f"{p['id']}.txt").read_text(encoding="utf-8")) for p in pairs]


def rank_of(expected: str, course_ids: list[str]) -> int | None:
    return course_ids.index(expected) + 1 if expected in course_ids else None


def retrieval_only(pairs: list[tuple[dict, str]], k: int) -> list[dict]:
    catalog = json.loads((DATA_DIR / "comp_sci.json").read_text(encoding="utf-8"))
    embedder = HashingEmbedder()
    index = CatalogIndex.build(catalog["courses"], embedder)
    rows = []
    for pair, text in pairs:
        ids = [r.course_id for r in index.search(text, embedder, k)]
        rows.append({"id": pair["id"], "expected": pair["expected_uw_course"], "rank": rank_of(pair["expected_uw_course"], ids), "retrieved": ids})
    return rows


def full_run(pairs: list[tuple[dict, str]]) -> list[dict]:
    rows = []
    for pair, text in pairs:
        row = {"id": pair["id"], "expected": pair["expected_uw_course"], "expected_recommendation": pair["expected_recommendation"]}
        try:
            result = match_course(text, "COMP SCI")
        except MatchingError as error:
            row.update(error=f"{type(error).__name__}: {error}")
            rows.append(row)
            print(f"{pair['id']}: {row['error']}", file=sys.stderr)
            continue
        suggested = [c.uw_course_id for c in result.candidates]
        row.update(
            rank=rank_of(pair["expected_uw_course"], suggested),
            retrieval_rank=rank_of(pair["expected_uw_course"], result.retrieved_course_ids),
            suggested=suggested,
            top_confidence=result.candidates[0].confidence if result.candidates else None,
            recommendation=result.recommendation,
            needs_manual_review=result.needs_manual_review,
            review_reasons=result.review_reasons,
        )
        rows.append(row)
    return rows


def summarize(rows: list[dict], ks: tuple[int, ...]) -> str:
    done = [r for r in rows if "error" not in r]
    lines = [f"{len(rows)} pairs, {len(rows) - len(done)} errors"]
    for k in ks:
        hits = sum(1 for r in done if r.get("rank") and r["rank"] <= k)
        lines.append(f"top-{k}: {hits}/{len(rows)}")
    if done and "recommendation" in done[0]:
        right = sum(1 for r in done if r["recommendation"] == r["expected_recommendation"])
        flagged = sum(1 for r in done if r["needs_manual_review"])
        lines.append(f"recommendation correct: {right}/{len(rows)}; flagged for manual review: {flagged}")
    return " | ".join(lines)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Run matching on the ground-truth pairs.")
    parser.add_argument("--retrieval-only", action="store_true", help="Offline retrieval check (no model calls)")
    parser.add_argument("--k", type=int, default=8, help="Retrieval depth for --retrieval-only")
    parser.add_argument("--only", nargs="*", help="Pair ids to run (default: all)")
    parser.add_argument("--out", type=Path, help="Write the per-pair rows as JSON here")
    args = parser.parse_args(argv)

    pairs = load_pairs(args.only)
    if args.retrieval_only:
        rows, ks = retrieval_only(pairs, args.k), (1, 3, args.k)
    else:
        rows, ks = full_run(pairs), (1, 3)
    for row in rows:
        shown = row.get("suggested", row.get("retrieved", []))[:3]
        print(f"{row['id']}  expected {row['expected']:<13} rank {row.get('rank')}  got {shown}  {row.get('error', '')}")
    print(summarize(rows, ks))
    if args.out:
        args.out.write_text(json.dumps(rows, indent=2) + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
