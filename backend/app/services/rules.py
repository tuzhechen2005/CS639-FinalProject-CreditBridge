"""Saved equivalency rules: a decision reused for the same outside course.

The proposal says a ruling holds for five years, which is why `expires_at` is
stored on the row rather than computed at read time: shortening the policy later
must not silently revive rulings that have already lapsed.
"""

from __future__ import annotations

from datetime import timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .. import models

RULE_LIFETIME = timedelta(days=365 * 5)


def find_for(db: Session, school: str, outside_code: str) -> models.EquivalencyRule | None:
    """The newest unexpired rule for this school and course code, if any.

    Matching is case-insensitive on both sides, because students type the
    school name by hand and "Madison College" and "madison college" are the
    same institution.
    """
    now = models.utcnow()
    stmt = (
        select(models.EquivalencyRule)
        .where(
            func.lower(models.EquivalencyRule.school) == school.strip().lower(),
            func.lower(models.EquivalencyRule.outside_code) == outside_code.strip().lower(),
            models.EquivalencyRule.expires_at > now,
        )
        .order_by(models.EquivalencyRule.saved_at.desc())
    )
    return db.scalars(stmt).first()


def save_from_decision(
    db: Session,
    req: models.TransferRequest,
    decision: models.Decision,
) -> models.EquivalencyRule:
    """Store this decision as precedent for later requests for the same course."""
    rule = models.EquivalencyRule(
        school=req.outside_school.strip(),
        outside_code=req.outside_code.strip().upper(),
        outside_title=req.outside_title.strip(),
        outcome=decision.outcome,
        uw_course_ids=list(decision.uw_course_ids or []),
        saved_by=decision.decided_by,
        saved_by_user_id=decision.decided_by_user_id,
        expires_at=models.utcnow() + RULE_LIFETIME,
    )
    db.add(rule)
    return rule
