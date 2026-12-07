"""Demo accounts, so a fresh clone is usable immediately.

Every account here is synthetic. T4 forbids real personal data, so the names
are invented, the student ids are made up (`S-20931`), and no record in this
file corresponds to a real person.

The password comes from `SEED_PASSWORD`. It has a weak, obvious default on
purpose: it is a demo credential for a demo dataset, and a strong-looking
constant committed to the repository would be worse — it would be a secret in
git history, which is exactly what T1.8 and the secret-detection job forbid.
The deployed instance sets `SEED_PASSWORD` in its own `.env`, which is never
committed.

Seeding is idempotent: an account that already exists is left untouched, so
restarting the container never resets a password somebody changed.
"""

from __future__ import annotations

import os

from sqlalchemy import select
from sqlalchemy.orm import Session

from . import models
from .security import hash_password

DEFAULT_PASSWORD = "demo-password-change-me"

DEMO_USERS = [
    {
        "email": "student@example.edu",
        "name": "Demo Student",
        "role": "student",
        "student_id": "S-20931",
        "department_code": None,
    },
    {
        "email": "student2@example.edu",
        "name": "Second Demo Student",
        "role": "student",
        "student_id": "S-20932",
        "department_code": None,
    },
    {
        "email": "staff@example.edu",
        "name": "Demo Registrar Staff",
        "role": "staff",
        "student_id": None,
        "department_code": None,
    },
    {
        "email": "department@example.edu",
        "name": "Demo CS Approver",
        "role": "department",
        "student_id": None,
        "department_code": "COMP SCI",
    },
    {
        "email": "admin@example.edu",
        "name": "Demo Administrator",
        "role": "admin",
        "student_id": None,
        "department_code": None,
    },
]


def seed_users(db: Session) -> list[str]:
    """Create any missing demo account. Returns the emails created."""
    password = os.getenv("SEED_PASSWORD", DEFAULT_PASSWORD)
    existing = set(db.scalars(select(models.User.email)).all())
    created: list[str] = []

    for spec in DEMO_USERS:
        if spec["email"] in existing:
            continue
        db.add(
            models.User(
                email=spec["email"],
                name=spec["name"],
                role=spec["role"],
                student_id=spec["student_id"],
                department_code=spec["department_code"],
                password_hash=hash_password(password),
            )
        )
        created.append(spec["email"])

    db.flush()
    return created
