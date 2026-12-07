"""FastAPI application. All browser traffic reaches it through nginx under /api/.

This file holds the app object, the health check used by Docker, the deploy job
and the smoke test, and the startup work that makes a fresh clone usable:
create any missing tables, load the course catalog, seed the demo accounts.

Routers are mounted below. Every one of them guards every route with a role
dependency from `app.deps`; `/api/health` is the only endpoint reachable
without signing in, and it touches neither the model nor the database.
"""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI

from .db import SessionLocal, create_all
from .routers import admin, auth, department, requests, staff
from .seed import seed_users
from .services.catalog import sync_all

log = logging.getLogger(__name__)


def prepare_database() -> None:
    """Create missing tables, load catalogs, seed demo accounts.

    Idempotent, so it is safe on every boot. Exposed as a function rather than
    buried in the lifespan handler so the tests can call it directly against
    their own database.
    """
    create_all()
    with SessionLocal() as db:
        codes = sync_all(db)
        created = seed_users(db)
        db.commit()
    log.info("startup: catalogs=%s, demo accounts created=%d", codes, len(created))


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Prepare the database on boot, but never die trying.

    A database that is not ready yet must not stop the process: Docker Compose
    and the deploy job decide the container is alive by polling `/api/health`,
    so a crash loop here would present as a broken deployment rather than as a
    slow database. The error is logged and the API comes up; the next request
    that needs a table will fail loudly with its own message.
    """
    try:
        prepare_database()
    except Exception:
        log.exception("startup database preparation failed; /api/health still serving")
    yield


app = FastAPI(
    title="CreditBridge API",
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
    lifespan=lifespan,
)

app.include_router(auth.router)
app.include_router(requests.router)
app.include_router(staff.router)
app.include_router(department.router)
app.include_router(admin.router)


@app.get("/api/health")
def health() -> dict[str, str]:
    """Liveness check. Does not call the model or the database, so it stays cheap."""
    return {"status": "ok"}
