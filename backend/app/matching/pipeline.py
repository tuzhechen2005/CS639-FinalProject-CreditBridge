"""Retrieval -> prompt -> model (one retry) -> schema check -> output checks -> MatchResult."""

from __future__ import annotations

import logging
import re

from pydantic import ValidationError

from .embeddings import Embedder
from .errors import MatchingUnavailable
from .guardrails import check_output
from .llm import ChatModel, ModelCallFailed
from .prompt import SYSTEM_PROMPT, build_user_message
from .retrieval import CatalogIndex
from .schema import MatchResult, ModelOutput

log = logging.getLogger(__name__)

_FENCE_RE = re.compile(r"^\s*```(?:json)?\s*|\s*```\s*$", re.IGNORECASE)


def parse_model_output(raw: str) -> ModelOutput:
    """Validate the model's text as `ModelOutput` (tolerates a ```json fence around it)."""
    return ModelOutput.model_validate_json(_FENCE_RE.sub("", raw))


class MatchingPipeline:
    def __init__(self, index: CatalogIndex, embedder: Embedder, chat: ChatModel, top_k: int = 8, attempts: int = 2):
        self.index = index
        self.embedder = embedder
        self.chat = chat
        self.top_k = top_k
        self.attempts = attempts

    def run(self, syllabus_text: str) -> MatchResult:
        retrieved = self.index.search(syllabus_text, self.embedder, self.top_k)
        retrieved_ids = [r.course_id for r in retrieved]
        output = self._ask_model(build_user_message(syllabus_text, retrieved))
        cleaned, reasons = check_output(output, syllabus_text, retrieved_ids)
        if reasons:
            log.info("match needs manual review: %s", reasons)
        return MatchResult(
            **cleaned.model_dump(),
            needs_manual_review=bool(reasons),
            review_reasons=reasons,
            retrieved_course_ids=retrieved_ids,
            model=self.chat.name,
        )

    def _ask_model(self, user_message: str) -> ModelOutput:
        """Call the model; on a failed call or an answer that breaks the schema, try once more."""
        problems: list[str] = []
        for attempt in range(1, self.attempts + 1):
            try:
                raw = self.chat.complete_json(SYSTEM_PROMPT, user_message)
            except ModelCallFailed as error:
                problems.append(f"attempt {attempt}: model call failed ({error})")
                continue
            try:
                return parse_model_output(raw)
            except ValidationError as error:
                problems.append(f"attempt {attempt}: answer did not match the schema ({error.error_count()} error(s))")
        log.warning("matching unavailable: %s", problems)
        raise MatchingUnavailable("The matching model did not return a usable answer: " + "; ".join(problems))
