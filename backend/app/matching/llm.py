"""The chat model that does the comparison, behind a small interface so tests can fake it."""

from __future__ import annotations

from typing import Protocol


class ModelCallFailed(Exception):
    """The model call timed out or errored (network, quota, server). Retried once by the pipeline."""


class ChatModel(Protocol):
    name: str

    def complete_json(self, system: str, user: str) -> str:
        """Return the model's raw text answer (expected to be one JSON object)."""
        ...


class VertexChatModel:
    """Gemini on Vertex AI through the Google Gen AI SDK, in JSON mode at temperature 0.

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
                    temperature=0.0,
                ),
            )
        except Exception as error:
            raise ModelCallFailed(str(error)) from error
        if not response.text:
            raise ModelCallFailed("empty response (possibly blocked by safety filters)")
        return response.text
