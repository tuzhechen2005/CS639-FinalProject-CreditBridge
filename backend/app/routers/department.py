"""Department approvers: the people who actually decide.

A decision is always a person's (T8.6). The AI's suggestion is on the screen
beside the form, and the audit log records both, so an override is visible as an
override rather than disappearing.
"""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select

from .. import models, schemas
from ..deps import DbSession, DepartmentUser
from ..services import access, audit, rules, serialize

router = APIRouter(tags=["department"])


@router.get("/api/department/requests", response_model=list[schemas.TransferRequestOut])
def list_department_queue(
    db: DbSession,
    user: DepartmentUser,
) -> list[schemas.TransferRequestOut]:
    """Requests forwarded to this approver's own department, oldest first.

    The department comes from the signed-in account, never from a parameter, so
    there is nothing a caller can vary to read another department's queue.
    """
    stmt = (
        select(models.TransferRequest)
        .where(
            models.TransferRequest.status == "with_department",
            models.TransferRequest.department == (user.department_code or ""),
        )
        .order_by(models.TransferRequest.submitted_at.asc(), models.TransferRequest.created_at.asc())
    )
    return serialize.request_list(db, list(db.scalars(stmt).all()))


@router.post("/api/requests/{request_id}/decision", response_model=schemas.TransferRequestOut)
def decide_request(
    request_id: int,
    body: schemas.DecisionInput,
    db: DbSession,
    user: DepartmentUser,
) -> schemas.TransferRequestOut:
    """Record the decision, and optionally save it as precedent."""
    req = access.get_viewable(db, user, request_id)
    access.assert_department_may_decide(user, req)

    course_ids = [c.strip().upper() for c in body.uw_course_ids if c.strip()]
    if body.outcome == "equivalent" and not course_ids:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Name at least one UW course for an equivalent decision.",
        )
    if body.outcome != "equivalent":
        # Only an `equivalent` outcome names courses; keeping ids on any other
        # outcome would make the student's result page contradict itself.
        course_ids = []

    known = set(
        db.scalars(select(models.UwCourse.id).where(models.UwCourse.id.in_(course_ids))).all()
    )
    unknown = [c for c in course_ids if c not in known]
    if unknown:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Not a UW course in the loaded catalog: {', '.join(unknown)}.",
        )

    decision = models.Decision(
        request_id=req.id,
        outcome=body.outcome,
        uw_course_ids=course_ids,
        note=body.note.strip(),
        decided_by="department",
        decided_by_user_id=user.id,
        reused=False,
    )
    db.add(decision)
    req.status = "decided"
    db.flush()

    audit.record(
        db,
        req,
        actor="department",
        action="decided",
        actor_user_id=user.id,
        note=decision.note,
        decision={"outcome": decision.outcome, "uw_course_ids": decision.uw_course_ids},
    )

    if body.save_rule:
        rules.save_from_decision(db, req, decision)

    db.commit()
    db.refresh(req)
    return serialize.request_out(db, req)
