"""Turn text into vectors for retrieval.

Two embedders share one interface:

- `VertexEmbedder`: the real one (Vertex AI text embeddings), used by the app.
- `HashingEmbedder`: a deterministic bag-of-words embedder with no network.
  Used by unit tests and by `run_pairs --retrieval-only` to measure retrieval
  before Vertex AI access exists. It is a lexical baseline, not a substitute.

An index built with one embedder can only be searched with the same one
(`CatalogIndex` checks `Embedder.name`).
"""

from __future__ import annotations

import hashlib
import itertools
import math
import re
from typing import Literal, Protocol

from .errors import MatchingUnavailable
from .llm import ModelCallFailed

Kind = Literal["document", "query"]


class Embedder(Protocol):
    name: str

    def embed(self, texts: list[str], *, kind: Kind) -> list[list[float]]: ...


def normalize(vector: list[float]) -> list[float]:
    length = math.sqrt(sum(v * v for v in vector))
    return [v / length for v in vector] if length else vector


_STOPWORDS = frozenset(
    ["a", "an", "and", "are", "as", "at", "be", "by", "course", "courses", "for", "from", "in", "include", "includes", "including", "into", "is", "it", "its", "of", "on", "or", "student", "students", "such", "that", "the", "their", "this", "to", "topics", "use", "using", "will", "with"]
)


def tokens(text: str) -> list[str]:
    """Lowercase content words with a light plural strip ('structures' -> 'structure')."""
    words = re.findall(r"[a-z0-9+#]+", text.lower())
    return [w[:-1] if len(w) > 4 and w.endswith("s") else w for w in words if w not in _STOPWORDS and len(w) > 1]


class HashingEmbedder:
    """Feature-hashed, log-weighted bag of words (unigrams + bigrams), L2-normalized."""

    def __init__(self, dimension: int = 1024):
        self.dimension = dimension
        self.name = f"hashing-bow-{dimension}"

    def _bucket(self, feature: str) -> int:
        digest = hashlib.md5(feature.encode("utf-8"), usedforsecurity=False).digest()
        return int.from_bytes(digest[:4], "little") % self.dimension

    def embed(self, texts: list[str], *, kind: Kind) -> list[list[float]]:
        vectors = []
        for text in texts:
            words = tokens(text)
            counts: dict[int, float] = {}
            for feature in words + [f"{a} {b}" for a, b in itertools.pairwise(words)]:
                bucket = self._bucket(feature)
                counts[bucket] = counts.get(bucket, 0.0) + 1.0
            vector = [0.0] * self.dimension
            for bucket, count in counts.items():
                vector[bucket] = 1.0 + math.log(count)
            vectors.append(normalize(vector))
        return vectors


class VertexEmbedder:
    """Vertex AI text embeddings through the Google Gen AI SDK (`google-genai`).

    Not exercised by CI (no credentials there); `run_pairs` exercises it.
    """

    BATCH = 16

    def __init__(self, model: str, project: str | None, location: str, timeout_seconds: float):
        self.name = f"vertex:{model}"
        self._model = model
        self._project = project
        self._location = location
        self._timeout_ms = int(timeout_seconds * 1000)
        self._client = None

    def _get_client(self):
        if self._client is None:
            from google import genai  # imported lazily so tests and CI do not need it
            from google.genai import types

            self._client = genai.Client(
                vertexai=True,
                project=self._project,
                location=self._location,
                http_options=types.HttpOptions(timeout=self._timeout_ms),
            )
        return self._client

    def _embed_batch(self, batch: list[str], task: str) -> list[list[float]]:
        from google.genai import types

        try:
            response = self._get_client().models.embed_content(
                model=self._model, contents=batch, config=types.EmbedContentConfig(task_type=task)
            )
        except Exception as error:  # the SDK raises many types; all mean "call failed"
            raise ModelCallFailed(str(error)) from error
        return [normalize(list(e.values)) for e in response.embeddings]

    def embed(self, texts: list[str], *, kind: Kind) -> list[list[float]]:
        task = "RETRIEVAL_DOCUMENT" if kind == "document" else "RETRIEVAL_QUERY"
        vectors: list[list[float]] = []
        for start in range(0, len(texts), self.BATCH):
            batch = texts[start : start + self.BATCH]
            try:
                vectors.extend(self._embed_batch(batch, task))
            except ModelCallFailed:
                try:  # one retry
                    vectors.extend(self._embed_batch(batch, task))
                except ModelCallFailed as error:
                    raise MatchingUnavailable(f"Embedding service failed: {error}") from error
        return vectors
