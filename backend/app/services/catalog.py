"""Loading the UW course catalog into the database.

The scraped catalog already lives on disk as JSON under
`app/matching/catalog/data/`, because the matching module needs it to build its
embeddings index. This module copies the same files into two tables so the
application can answer catalog questions — "what is COMP SCI 300 called?",
"is this a real course id?" — without reading a file on every request, and so
the admin screen has something to show and re-index.

The JSON on disk stays the source of truth. Nothing here ever writes back to it.
"""

from __future__ import annotations

import json
from datetime import datetime
from pathlib import Path

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import models

DATA_DIR = Path(__file__).resolve().parent.parent / "matching" / "catalog" / "data"

DEPARTMENT_NAMES = {
    "COMP SCI": "Computer Sciences",
    "MATH": "Mathematics",
}


def _parse_iso(value: str | None) -> datetime | None:
    """Parse the scraper's timestamp into naive UTC.

    Python 3.11's `fromisoformat` already understands a trailing `Z`, so the
    string is handed over untouched. A timestamp that will not parse returns
    None rather than raising: a malformed date in a catalog file should leave
    the admin screen showing "never retrieved", not refuse to load 138 courses.
    """
    if not value:
        return None
    try:
        parsed = datetime.fromisoformat(value)
    except ValueError:
        return None
    if parsed.tzinfo is None:
        return parsed
    return parsed.astimezone(tz=None).replace(tzinfo=None)


def _data_file(code: str) -> Path:
    """`COMP SCI` -> `.../data/comp_sci.json`, the scraper's own naming."""
    return DATA_DIR / f"{code.strip().lower().replace(' ', '_')}.json"


def load_department(db: Session, code: str) -> models.CatalogDepartment:
    """Load (or reload) one department's courses from its JSON file.

    Courses are upserted rather than deleted and re-inserted: a decision may
    name a course id, and deleting the row even briefly would break that
    reference inside a single transaction.
    """
    code = code.strip().upper()
    path = _data_file(code)
    if not path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No catalog file for {code}.",
        )

    raw = json.loads(path.read_text(encoding="utf-8"))
    courses = raw.get("courses", [])

    dept = db.get(models.CatalogDepartment, code)
    if dept is None:
        dept = models.CatalogDepartment(code=code, name=DEPARTMENT_NAMES.get(code, code.title()))
        db.add(dept)

    existing = {row.id: row for row in db.scalars(
        select(models.UwCourse).where(models.UwCourse.department_code == code)
    ).all()}

    for course in courses:
        course_id = str(course.get("id", "")).strip()
        if not course_id:
            continue
        row = existing.get(course_id)
        if row is None:
            row = models.UwCourse(id=course_id, department_code=code)
            db.add(row)
        row.title = str(course.get("title", ""))[:255]
        row.cross_listed_ids = list(course.get("cross_listed_ids") or [])
        row.min_credits = float(course.get("min_credits") or 0)
        row.max_credits = float(course.get("max_credits") or 0)

    dept.loaded = True
    dept.course_count = len(courses)
    dept.retrieved_at = _parse_iso(raw.get("retrieved_at"))
    db.flush()
    return dept


def reindex_department(db: Session, code: str) -> models.CatalogDepartment:
    """Reload a department and stamp `indexed_at`.

    The embeddings index itself is rebuilt offline by the matching module's
    `load_catalog` script; this records that the catalog behind it was
    refreshed, which is what the admin screen reports.
    """
    dept = load_department(db, code)
    dept.indexed_at = models.utcnow()
    db.flush()
    return dept


def sync_all(db: Session) -> list[str]:
    """Load every catalog file present. Returns the codes loaded.

    Called once at startup so a fresh database is usable immediately, and safe
    to call again because `load_department` upserts.
    """
    loaded: list[str] = []
    if not DATA_DIR.exists():
        return loaded
    for path in sorted(DATA_DIR.glob("*.json")):
        code = path.stem.replace("_", " ").upper()
        try:
            load_department(db, code)
            loaded.append(code)
        except HTTPException:
            continue
    return loaded
