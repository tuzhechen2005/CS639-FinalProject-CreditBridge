"""Retrieval over the UW catalog: one chunk per course, cosine similarity in Python.

One Computer Sciences catalog is ~140 courses, so a linear scan is instant and
needs no vector database (see the proposal's stack table). Each chunk holds a
course's code, title, description and learning outcomes: the text the model
compares against.

Until the backend's `catalog_chunks` table exists, the index is stored as a JSON
file next to the catalog (`<subject>.index.json`, built by
`python -m app.matching.catalog.load_catalog`).
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path

from .embeddings import Embedder, normalize


@dataclass(frozen=True)
class Chunk:
    course_id: str
    title: str
    text: str
    embedding: list[float]


@dataclass(frozen=True)
class Retrieved:
    course_id: str
    title: str
    text: str
    score: float


GRADUATE_ONLY_FROM = 700
"""UW–Madison course numbers 700+ are graduate-only. Transfer equivalents are granted
for courses similar to the *undergraduate* curriculum, so those are not candidates."""


def transfer_eligible(course: dict) -> bool:
    return bool(course.get("description")) and course["number"] < GRADUATE_ONLY_FROM


def course_text(course: dict) -> str:
    """The text that represents one catalog course, for embedding and for the prompt."""
    lines = [f"{course['id']}: {course['title'].title()}"]
    if course.get("cross_listed_ids"):
        lines.append("Cross-listed as: " + ", ".join(course["cross_listed_ids"]))
    credits = (
        f"{course['min_credits']}" if course["min_credits"] == course["max_credits"] else
        f"{course['min_credits']}-{course['max_credits']}"
    )
    lines.append(f"Credits: {credits}")
    if course.get("description"):
        lines.append(f"Description: {course['description']}")
    outcomes = [o["text"] for o in course.get("learning_outcomes", [])]
    if outcomes:
        lines.append("Learning outcomes:")
        lines.extend(f"- {o}" for o in outcomes)
    return "\n".join(lines)


class CatalogIndex:
    def __init__(self, chunks: list[Chunk], embedder_name: str):
        self.chunks = chunks
        self.embedder_name = embedder_name

    @property
    def course_ids(self) -> set[str]:
        return {c.course_id for c in self.chunks}

    @classmethod
    def build(cls, courses: list[dict], embedder: Embedder) -> CatalogIndex:
        usable = [c for c in courses if transfer_eligible(c)]
        texts = [course_text(c) for c in usable]
        vectors = embedder.embed(texts, kind="document")
        chunks = [
            Chunk(course_id=c["id"], title=c["title"], text=t, embedding=v)
            for c, t, v in zip(usable, texts, vectors, strict=True)
        ]
        return cls(chunks, embedder.name)

    def search(self, query: str, embedder: Embedder, k: int) -> list[Retrieved]:
        if embedder.name != self.embedder_name:
            raise ValueError(f"index was built with {self.embedder_name}, not {embedder.name}; rebuild it")
        [query_vector] = embedder.embed([query], kind="query")
        scored = [
            (sum(a * b for a, b in zip(query_vector, chunk.embedding, strict=True)), chunk) for chunk in self.chunks
        ]
        scored.sort(key=lambda pair: pair[0], reverse=True)
        return [Retrieved(c.course_id, c.title, c.text, round(score, 4)) for score, c in scored[:k]]

    def save(self, path: Path, source: str) -> None:
        payload = {
            "embedder": self.embedder_name,
            "source": source,
            "built_at": datetime.now(UTC).isoformat(timespec="seconds"),
            "chunks": [
                {"course_id": c.course_id, "title": c.title, "text": c.text, "embedding": [round(v, 6) for v in c.embedding]}
                for c in self.chunks
            ],
        }
        path.write_text(json.dumps(payload) + "\n", encoding="utf-8")

    @classmethod
    def load(cls, path: Path) -> CatalogIndex:
        payload = json.loads(path.read_text(encoding="utf-8"))
        chunks = [
            Chunk(c["course_id"], c["title"], c["text"], normalize(c["embedding"])) for c in payload["chunks"]
        ]
        return cls(chunks, payload["embedder"])
