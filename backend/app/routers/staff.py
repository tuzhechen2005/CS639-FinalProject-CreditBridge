"""Registrar staff: triage the queue, forward to a department, ask the student.

Staff never decide a request themselves in this workflow. They route it: to a
department approver who owns the subject, or back to the student for more
information. That keeps the final academic judgement with the department, which
is the arrangement docs/proposal.md describes.
"""

from __future__ import annotations

from fastapi import APIRouter
from sqlalchemy import select

from .. import models, schemas
from ..deps import DbSession, StaffUser
from ..services import access, audit, serialize

router = APIRouter(tags=["staff"])


@router.get("/api/staff/requests", response_model=list[schemas.TransferRequestOut])
def list_staff_queue(
    db: DbSession,
    _: StaffUser,
) -> list[schemas.TransferRequestOut]:
    """Everything waiting on staff, oldest first.

    `ai_pending` requests are in this queue by design: the model could not run,
    so a person has to look at them. Oldest first so nothing is starved.
    """
    stmt = (
        select(models.TransferRequest)
        .where(models.TransferRequest.status.in_(tuple(access.STAFF_QUEUE)))
        .order_by(models.TransferRequest.submitted_at.asc(), models.TransferRequest.created_at.asc())
    )
    return serialize.request_list(db, list(db.scalars(stmt).all()))


@router.post("/api/requests/{request_id}/forward", response_model=schemas.TransferRequestOut)
def forward_request(
    request_id: int,
    body: schemas.ForwardInput,
    db: DbSession,
    user: StaffUser,
) -> schemas.TransferRequestOut:
    """Send a request to the owning department with a question."""
    req = access.get_viewable(db, user, request_id)
    access.assert_staff_may_route(req)

    req.status = "with_department"
    req.forward_note = body.note.strip()
    req.info_request = None
    audit.record(
        db, req, actor="staff", action="forwarded", actor_user_id=user.id, note=req.forward_note
    )
    db.commit()
    db.refresh(req)
    return serialize.request_out(db, req)


@router.post("/api/requests/{request_id}/request-info", response_model=schemas.TransferRequestOut)
def request_info(
    request_id: int,
    body: schemas.InfoRequestInput,
    db: DbSession,
    user: StaffUser,
) -> schemas.TransferRequestOut:
    """Hand a request back to the student with a question.

    This returns it to the student's own private states, so it leaves the staff
    queue until they revise and send it again.
    """
    req = access.get_viewable(db, user, request_id)
    access.assert_staff_may_route(req)

    req.status = "needs_info"
    req.info_request = body.message.strip()
    audit.record(
        db, req, actor="staff", action="info_requested", actor_user_id=user.id, note=req.info_request
    )
    db.commit()
    db.refresh(req)
    return serialize.request_out(db, req)
