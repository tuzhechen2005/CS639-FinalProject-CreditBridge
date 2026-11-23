"""Build the retrieval index for one department's catalog.

    python -m app.matching.catalog.load_catalog comp_sci                 # Vertex AI embeddings
    python -m app.matching.catalog.load_catalog comp_sci --embedder hashing

Run from `backend/`. Reads `data/<subject>.json` (written by scrape_guide) and
writes `data/<subject>.index.json`, which `match_course` searches. Re-run it
after the catalog changes. Vertex AI needs `GOOGLE_CLOUD_PROJECT` and
application-default credentials (see app/matching/config.py).
"""

from __future__ import annotations

import argparse
import json
import sys

from ..config import DATA_DIR, Settings, index_path
from ..embeddings import Embedder, HashingEmbedder, VertexEmbedder
from ..errors import MatchingUnavailable
from ..retrieval import CatalogIndex


def make_embedder(kind: str, settings: Settings) -> Embedder:
    if kind == "hashing":
        return HashingEmbedder()
    return VertexEmbedder(settings.embedding_model, settings.project, settings.location, settings.timeout_seconds)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Build the catalog retrieval index.")
    parser.add_argument("subject", help="Catalog slug, e.g. comp_sci")
    parser.add_argument("--embedder", choices=["vertex", "hashing"], default="vertex")
    args = parser.parse_args(argv)

    catalog_file = DATA_DIR / f"{args.subject}.json"
    catalog = json.loads(catalog_file.read_text(encoding="utf-8"))
    try:
        index = CatalogIndex.build(catalog["courses"], make_embedder(args.embedder, Settings.from_env()))
    except MatchingUnavailable as error:
        print(f"Could not embed the catalog: {error}", file=sys.stderr)
        return 1
    out = index_path(catalog["subject"])
    index.save(out, source=catalog["source"])
    print(f"{len(index.chunks)} chunks embedded with {index.embedder_name} -> {out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
