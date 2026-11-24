"""The single entry point of the matching module: `match_course`."""

from __future__ import annotations

import importlib.util
from functools import lru_cache

from .config import Settings, index_path
from .embeddings import VertexEmbedder
from .errors import InvalidMatchInput, MatchingUnavailable
from .llm import VertexChatModel
from .pipeline import MatchingPipeline
from .retrieval import CatalogIndex
from .schema import MatchResult
from .testing import fake_match_result

SUPPORTED_DEPARTMENTS = frozenset({"COMP SCI"})
"""Departments whose catalog is loaded. Mathematics ('MATH') is a should-have."""

MAX_SYLLABUS_CHARS = 50_000
"""Longer syllabi are rejected before they reach the model (cost and injection surface)."""

MIN_SYLLABUS_CHARS = 20


def validate_input(syllabus_text: str, department: str) -> tuple[str, str]:
    """Return the cleaned (syllabus_text, department) or raise `InvalidMatchInput`."""
    text = (syllabus_text or "").strip()
    dept = (department or "").strip().upper()
    if dept not in SUPPORTED_DEPARTMENTS:
        raise InvalidMatchInput(
            f"Department {department!r} is not supported yet. Supported: {', '.join(sorted(SUPPORTED_DEPARTMENTS))}."
        )
    if len(text) < MIN_SYLLABUS_CHARS:
        raise InvalidMatchInput("The syllabus text is empty or too short to compare.")
    if len(text) > MAX_SYLLABUS_CHARS:
        raise InvalidMatchInput(f"The syllabus text is longer than {MAX_SYLLABUS_CHARS} characters.")
    return text, dept


def match_course(syllabus_text: str, department: str) -> MatchResult:
    """Suggest up to three UW–Madison equivalents for an outside course.

    Args:
        syllabus_text: The outside course's syllabus or catalog description.
            Untrusted text controlled by the student; it is only ever passed to
            the model as data.
        department: UW department to search, e.g. "COMP SCI".

    Returns:
        A schema-checked `MatchResult`. It is a recommendation only; a person
        makes every official decision.

    Raises:
        InvalidMatchInput: the input cannot be matched (show the message).
        MatchingUnavailable: the model is slow or down (save as `ai_pending`).

    With the environment variable ``MODEL_PROVIDER=mock`` (as in CI) it returns
    a fixed fake result and makes no network calls.
    """
    text, dept = validate_input(syllabus_text, department)
    settings = Settings.from_env()
    if settings.provider == "mock":
        return fake_match_result()
    return get_pipeline(dept, settings).run(text)


def _google_genai_installed() -> bool:
    try:
        return importlib.util.find_spec("google.genai") is not None
    except ModuleNotFoundError:
        return False


@lru_cache(maxsize=4)
def get_pipeline(department: str, settings: Settings) -> MatchingPipeline:
    """Build (once per department and settings) the real Vertex AI pipeline.

    Every setup problem becomes `MatchingUnavailable`, so the backend saves the
    request as `ai_pending` instead of crashing.
    """
    if settings.provider != "vertex":
        raise MatchingUnavailable(f"Unknown MODEL_PROVIDER {settings.provider!r} (use 'vertex' or 'mock').")
    if not settings.project:
        raise MatchingUnavailable("GOOGLE_CLOUD_PROJECT is not set.")
    if not _google_genai_installed():
        raise MatchingUnavailable("The google-genai package is not installed.")
    path = index_path(department)
    if not path.exists():
        raise MatchingUnavailable(f"Catalog index {path.name} is missing; run app.matching.catalog.load_catalog.")
    index = CatalogIndex.load(path)
    embedder = VertexEmbedder(settings.embedding_model, settings.project, settings.location, settings.timeout_seconds)
    if index.embedder_name != embedder.name:
        raise MatchingUnavailable(f"Catalog index was built with {index.embedder_name}, not {embedder.name}; rebuild it.")
    chat = VertexChatModel(settings.chat_model, settings.project, settings.chat_location, settings.timeout_seconds)
    return MatchingPipeline(index, embedder, chat, top_k=settings.top_k)
