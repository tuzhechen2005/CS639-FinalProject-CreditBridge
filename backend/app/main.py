"""FastAPI application. All browser traffic reaches it through nginx under /api/.

This file only holds the app object and the health check used by Docker, the
deploy job and the smoke test. Feature routers (auth, requests, reviews, ...)
are added here by the backend owner.
"""

from __future__ import annotations

from fastapi import FastAPI

app = FastAPI(title="CreditBridge API", docs_url="/api/docs", openapi_url="/api/openapi.json")


@app.get("/api/health")
def health() -> dict[str, str]:
    """Liveness check. Does not call the model or the database, so it stays cheap."""
    return {"status": "ok"}
