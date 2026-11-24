#!/bin/sh
# Start the backend. With a real model, first build the catalog retrieval index if it
# is missing (it is not in Git: see .gitignore). A failure here does not stop the app:
# match_course then raises MatchingUnavailable and requests are saved as ai_pending.
set -u

if [ "${MODEL_PROVIDER:-vertex}" != "mock" ] && [ ! -f app/matching/catalog/data/comp_sci.index.json ]; then
  echo "Building the COMP SCI catalog index with Vertex AI embeddings..."
  python -m app.matching.catalog.load_catalog comp_sci \
    || echo "WARNING: could not build the catalog index; matching stays unavailable until it exists."
fi

exec "$@"
