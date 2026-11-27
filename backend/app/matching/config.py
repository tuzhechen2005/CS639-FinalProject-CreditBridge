"""Settings for the matching module, read from environment variables.

| Variable | Default | Meaning |
|---|---|---|
| MODEL_PROVIDER | vertex | `vertex` (real model) or `mock` (fixed fake result, no network; CI uses this) |
| GOOGLE_CLOUD_PROJECT | (none) | GCP project with Vertex AI enabled |
| GOOGLE_CLOUD_LOCATION | us-central1 | Vertex AI region for the embedding model |
| MATCHING_CHAT_LOCATION | global | Vertex AI location for the chat model (current Gemini models are served from `global`) |
| MATCHING_CHAT_MODEL | gemini-3.8-flash | Model that compares the syllabus with the candidates |
| MATCHING_EMBEDDING_MODEL | text-embedding-005 | Model that embeds catalog chunks and syllabi |
| MATCHING_TIMEOUT_SECONDS | 60 | Timeout for each model call (there is one retry) |
| MATCHING_TOP_K | 8 | How many UW courses retrieval passes to the model |

No key file is used: on the VM the attached service account provides credentials,
and on a laptop `gcloud auth application-default login` does.
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

DATA_DIR = Path(__file__).parent / "catalog" / "data"


@dataclass(frozen=True)
class Settings:
    provider: str = "vertex"
    project: str | None = None
    location: str = "us-central1"
    chat_location: str = "global"
    chat_model: str = "gemini-3.8-flash"
    embedding_model: str = "text-embedding-005"
    timeout_seconds: float = 60.0
    top_k: int = 8

    @classmethod
    def from_env(cls) -> Settings:
        return cls(
            provider=os.environ.get("MODEL_PROVIDER", "vertex").strip().lower() or "vertex",
            project=os.environ.get("GOOGLE_CLOUD_PROJECT") or None,
            location=os.environ.get("GOOGLE_CLOUD_LOCATION", "us-central1"),
            chat_location=os.environ.get("MATCHING_CHAT_LOCATION", "global"),
            chat_model=os.environ.get("MATCHING_CHAT_MODEL", "gemini-3.8-flash"),
            embedding_model=os.environ.get("MATCHING_EMBEDDING_MODEL", "text-embedding-005"),
            timeout_seconds=float(os.environ.get("MATCHING_TIMEOUT_SECONDS", "60")),
            top_k=int(os.environ.get("MATCHING_TOP_K", "8")),
        )


def department_slug(department: str) -> str:
    """'COMP SCI' -> 'comp_sci' (the catalog and index file name)."""
    return department.strip().lower().replace(" ", "_")


def index_path(department: str) -> Path:
    return DATA_DIR / f"{department_slug(department)}.index.json"
