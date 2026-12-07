"""Test fixtures for the API.

Two things matter here.

**The database is SQLite, chosen before `app.db` is imported.** Setting
`DATABASE_URL` at module import time is what makes that work: pytest imports
`conftest.py` before any test module, and `app.db` builds its engine at import
time, so by the time anything touches `app.db` the variable is already set.
That is why this block sits at the top of the file and not inside a fixture.

**Every test starts from an empty schema.** `client` drops and recreates the
tables, so no test can depend on a row another test happened to leave behind.

No test needs MySQL, a model, or credentials: `MODEL_PROVIDER=mock` makes
`match_course` return a fixed result with no network call, which is what lets
the CI `test` job run with nothing provisioned.
"""

from __future__ import annotations

import os
import tempfile
from pathlib import Path

_TMP_DB = Path(tempfile.gettempdir()) / "creditbridge-tests.sqlite3"
os.environ["DATABASE_URL"] = f"sqlite+pysqlite:///{_TMP_DB}"
os.environ.setdefault("MODEL_PROVIDER", "mock")
os.environ.setdefault("SEED_PASSWORD", "test-password")

import pytest
from fastapi.testclient import TestClient

from app.db import Base, engine
from app.main import app, prepare_database

PASSWORD = "test-password"

STUDENT = "student@example.edu"
STUDENT2 = "student2@example.edu"
STAFF = "staff@example.edu"
DEPARTMENT = "department@example.edu"
ADMIN = "admin@example.edu"

SYLLABUS = (
    "Covers arrays, linked lists, stacks, queues, binary trees, graphs, "
    "sorting algorithms and asymptotic analysis, implemented in Java."
)

REQUEST_BODY = {
    "outside": {
        "school": "Madison College",
        "code": "CSC 211",
        "title": "Data Structures in Java",
        "credits": 4,
        "term": "Spring 2026",
    },
    "department": "COMP SCI",
    "syllabus_text": SYLLABUS,
}


@pytest.fixture
def client():
    """A TestClient against a freshly created, freshly seeded database."""
    Base.metadata.drop_all(bind=engine)
    prepare_database()
    with TestClient(app) as test_client:
        yield test_client


def sign_in(client: TestClient, email: str) -> None:
    """Sign in, leaving the session cookie on the client for later calls."""
    response = client.post("/api/auth/login", json={"email": email, "password": PASSWORD})
    assert response.status_code == 200, response.text


def sign_out(client: TestClient) -> None:
    client.post("/api/auth/logout")
    client.cookies.clear()


def make_request(client: TestClient, **overrides) -> dict:
    """Create one transfer request as the signed-in student."""
    body = {**REQUEST_BODY, **overrides}
    response = client.post("/api/requests", json=body)
    assert response.status_code == 201, response.text
    return response.json()
