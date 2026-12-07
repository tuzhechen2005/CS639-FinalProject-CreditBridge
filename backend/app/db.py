"""Database engine, session factory and the declarative base.

The URL comes from the environment so the same code runs in three places:

- Docker Compose and the VM: MySQL, built from the ``MYSQL_*`` variables that
  ``docker-compose.yml`` already sets for the backend service.
- CI and ``pytest``: no MySQL container is running, so an in-file SQLite
  database is used instead. Nothing in this module or in ``models.py`` uses a
  MySQL-only type, which is what makes that substitution safe.
- Anywhere: ``DATABASE_URL`` overrides both, for a throwaway database or a
  hosted one.

Sessions are per-request. ``get_db`` is the only way a route obtains one, so a
route cannot accidentally keep a session alive past its response.
"""

from __future__ import annotations

import os
from collections.abc import Iterator
from pathlib import Path

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker


class Base(DeclarativeBase):
    """Declarative base for every table in ``models.py``."""


def database_url() -> str:
    """Build the SQLAlchemy URL for this environment.

    An explicit ``DATABASE_URL`` always wins. Otherwise, if ``MYSQL_HOST`` is
    set (Compose sets it), talk to MySQL. With neither, fall back to SQLite so
    that `pytest` and a bare `uvicorn` run with no services at all.
    """
    explicit = os.getenv("DATABASE_URL", "").strip()
    if explicit:
        return explicit

    host = os.getenv("MYSQL_HOST", "").strip()
    if host:
        user = os.getenv("MYSQL_USER", "app_user")
        password = os.getenv("MYSQL_PASSWORD", "")
        name = os.getenv("MYSQL_DATABASE", "creditbridge")
        port = os.getenv("MYSQL_PORT", "3306")
        return f"mysql+pymysql://{user}:{password}@{host}:{port}/{name}?charset=utf8mb4"

    sqlite_path = Path(os.getenv("SQLITE_PATH", "/tmp/creditbridge.sqlite3"))
    return f"sqlite+pysqlite:///{sqlite_path}"


def _make_engine():
    url = database_url()
    if url.startswith("sqlite"):
        # check_same_thread=False: TestClient runs requests on a worker thread.
        return create_engine(url, connect_args={"check_same_thread": False}, future=True)
    # pool_pre_ping: MySQL drops idle connections, and the VM keeps the API up
    # between visitors. Without this the first request after a quiet period
    # fails with a stale-connection error instead of transparently reconnecting.
    return create_engine(url, pool_pre_ping=True, pool_recycle=1800, future=True)


engine = _make_engine()

SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)


def get_db() -> Iterator[Session]:
    """FastAPI dependency: one session per request, always closed."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def create_all() -> None:
    """Create any missing tables.

    The project has no migration tool, so this runs at startup and is a no-op
    once the schema exists. It never drops or alters a column: a real schema
    change would need a migration, which is called out in docs/spec.md.
    """
    from . import models  # noqa: F401  (import registers the mappers)

    Base.metadata.create_all(bind=engine)
