"""Writing the audit log (T8.6: a person can see why, and override).

One function, called from every route that changes a request. It snapshots the
AI's suggestion *as it stands at that moment* so that a later re-match cannot
rewrite the record of what the reviewer was actually looking at.
"""

from __future__ import annotations

from sqlalchemy.orm import Session

from .. import models


def ai_snapshot(req: models.TransferRequest) -> dict | None:
    """The AI's top suggestion right now, or None when there is none.

    `ai_pending` requests have no match row at all; that is recorded as a null
    rather than as a zero-confidence suggestion, because "the model never ran"
    and "the model was unsure" are different facts for anyone auditing later.
    """
    if req.match is None:
        return None
    return {
        "outcome": req.match.recommendation,
        "uw_course_id": req.match.top_uw_course_id,
        "confidence": req.match.top_confidence,
    }


def record(
    db: Session,
    req: models.TransferRequest,
    *,
    actor: str,
    action: str,
    actor_user_id: int | None = None,
    note: str | None = None,
    decision: dict | None = None,
) -> models.AuditEvent:
    """Append one event. Never updates or deletes an existing row."""
    event = models.AuditEvent(
        request_id=req.id,
        course=req.course_label,
        actor=actor,
        actor_user_id=actor_user_id,
        action=action,
        ai=ai_snapshot(req),
        decision=decision,
        note=note,
    )
    db.add(event)
    return event
