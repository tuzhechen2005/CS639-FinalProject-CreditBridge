"""Student-facing request endpoints.

The student's whole workflow lives here: create, read, revise, send for review.
Matching runs on create and on every revision, so what a reviewer eventually
sees always corresponds to the syllabus text as it now stands.
"""

from __future__ import annotations

from fastapi import APIRouter, status
from sqlalchemy import select

from .. import models, schemas
from ..deps import CurrentUser, DbSession, StudentUser
from ..services import access, audit, rules, serialize
from ..services.matching import run_match

router = APIRouter(prefix="/api/requests", tags=["requests"])


@router.get("", response_model=list[schemas.TransferRequestOut])
def list_my_requests(
    db: DbSession,
    user: StudentUser,
) -> list[schemas.TransferRequestOut]:
    """The signed-in student's own requests, newest first."""
    stmt = (
        select(models.TransferRequest)
        .where(models.TransferRequest.student_user_id == user.id)
        .order_by(models.TransferRequest.created_at.desc())
    )
    return serialize.request_list(db, list(db.scalars(stmt).all()))


@router.get("/{request_id}", response_model=schemas.TransferRequestOut)
def get_request(
    request_id: int,
    db: DbSession,
    user: CurrentUser,
) -> schemas.TransferRequestOut:
    """One request, if this user may see it.

    Open to every role: `access.get_viewable` decides, and it answers 404 rather
    than 403 so an id the caller may not read is indistinguishable from one that
    does not exist.
    """
    req = access.get_viewable(db, user, request_id)
    return serialize.request_out(db, req)


@router.post("", response_model=schemas.TransferRequestOut, status_code=status.HTTP_201_CREATED)
def create_request(
    body: schemas.RequestInput,
    db: DbSession,
    user: StudentUser,
) -> schemas.TransferRequestOut:
    """Save a new request and run matching on it.

    The row is written and flushed *before* the model is called, so that an
    unavailable model leaves a saved `ai_pending` request rather than nothing.
    """
    req = models.TransferRequest(
        student_user_id=user.id,
        student_id=user.student_id or f"S-{user.id:05d}",
        status="draft",
        outside_school=body.outside.school.strip(),
        outside_code=body.outside.code.strip().upper(),
        outside_title=body.outside.title.strip(),
        outside_credits=body.outside.credits,
        outside_term=body.outside.term.strip(),
        department=body.department.strip().upper(),
        syllabus_text=body.syllabus_text,
    )
    db.add(req)
    db.flush()

    run_match(db, req)
    db.commit()
    db.refresh(req)
    return serialize.request_out(db, req)


@router.put("/{request_id}", response_model=schemas.TransferRequestOut)
def update_request(
    request_id: int,
    body: schemas.RequestInput,
    db: DbSession,
    user: StudentUser,
) -> schemas.TransferRequestOut:
    """Revise a `draft` or `needs_info` request and match it again."""
    req = access.get_viewable(db, user, request_id)
    access.assert_student_may_edit(req)

    req.outside_school = body.outside.school.strip()
    req.outside_code = body.outside.code.strip().upper()
    req.outside_title = body.outside.title.strip()
    req.outside_credits = body.outside.credits
    req.outside_term = body.outside.term.strip()
    req.department = body.department.strip().upper()
    req.syllabus_text = body.syllabus_text
    # Staff's question has been answered by this revision.
    req.info_request = None
    db.flush()

    run_match(db, req)
    db.commit()
    db.refresh(req)
    return serialize.request_out(db, req)


@router.post("/{request_id}/submit", response_model=schemas.TransferRequestOut)
def send_for_review(
    request_id: int,
    db: DbSession,
    user: StudentUser,
) -> schemas.TransferRequestOut:
    """Send a request for official review.

    If an unexpired rule already covers this school and course, the earlier
    human decision is applied immediately and the request is `decided`. The
    student gets an answer in one step instead of queueing behind a question
    somebody has already answered, and the decision is marked `reused` so the
    screens can say so plainly.
    """
    req = access.get_viewable(db, user, request_id)
    access.assert_student_may_edit(req)

    req.status = "in_staff_review"
    req.submitted_at = models.utcnow()
    req.info_request = None
    audit.record(db, req, actor="student", action="submitted", actor_user_id=user.id)

    rule = rules.find_for(db, req.outside_school, req.outside_code)
    if rule is not None:
        decision = models.Decision(
            request_id=req.id,
            outcome=rule.outcome,
            uw_course_ids=list(rule.uw_course_ids or []),
            note=(
                "Applied automatically from an earlier decision for the same course at "
                f"{rule.school} (saved {rule.saved_at.date()})."
            ),
            decided_by=rule.saved_by,
            decided_by_user_id=rule.saved_by_user_id,
            reused=True,
        )
        db.add(decision)
        req.status = "decided"
        db.flush()
        audit.record(
            db,
            req,
            actor="system",
            action="decided",
            note=f"Reused saved rule #{rule.id}.",
            decision={"outcome": decision.outcome, "uw_course_ids": decision.uw_course_ids},
        )

    db.commit()
    db.refresh(req)
    return serialize.request_out(db, req)
