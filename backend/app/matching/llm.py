"""The chat model that does the comparison, behind a small interface so tests can fake it."""

from __future__ import annotations

from typing import Protocol

from .schema import ModelOutput


def model_facing_schema() -> dict:
    """`ModelOutput`'s JSON schema with every field required.

    In the Pydantic schema, fields with defaults are optional; under constrained
    decoding Gemini then sometimes omits `candidates` or answers with the verdict
    before the evidence (found in evaluation run 2). Requiring every field, in the
    declared order (outcomes, candidates, recommendation, missing information), fixes both.
    """
    schema = ModelOutput.model_json_schema()
    for node in [schema, *schema.get("$defs", {}).values()]:
        if "properties" in node:
            node["required"] = list(node["properties"])
    return schema


RESPONSE_SCHEMA = model_facing_schema()


class ModelCallFailed(Exception):
    """The model call timed out or errored (network, quota, server). Retried once by the pipeline."""


class ChatModel(Protocol):
    name: str

    def complete_json(self, system: str, user: str) -> str:
        """Return the model's raw text answer (expected to be one JSON object)."""
        ...


class VertexChatModel:
    """Gemini on Vertex AI through the Google Gen AI SDK, at temperature 0.

    Gemini is given the `ModelOutput` JSON schema (`response_json_schema`), so its answer
    is constrained to our fields while it is generated. The pipeline still validates
    the answer with Pydantic before using it: the model's promise is not a guardrail.

    Not exercised by CI (no credentials there); `run_pairs` exercises it.
    """

    def __init__(self, model: str, project: str | None, location: str, timeout_seconds: float):
        self.name = model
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

    def complete_json(self, system: str, user: str) -> str:
        from google.genai import types

        try:
            response = self._get_client().models.generate_content(
                model=self.name,
                contents=user,
                config=types.GenerateContentConfig(
                    system_instruction=system,
                    response_mime_type="application/json",
                    response_json_schema=RESPONSE_SCHEMA,
                    temperature=0.0,
                ),
            )
        except Exception as error:
            raise ModelCallFailed(str(error)) from error
        if not response.text:
            raise ModelCallFailed("empty response (possibly blocked by safety filters)")
        return response.text
