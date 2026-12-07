"""Turn ORM rows into the shapes the screens expect."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import models, schemas


def _course_ids(req: models.TransferRequest) -> set[str]:
    """Every UW course id mentioned anywhere on this request.

    The frontend renders a candidate's title and credits from `uw_courses`, so
    the response has to carry a catalog entry for each id it mentions —
    including the ones a decision names, which may not appear among the AI's
    candidates at all when a reviewer overrode it.
    """
    ids: set[str] = set()
    if req.match is not None:
        for candidate in req.match.payload.get("candidates", []) or []:
            cid = candidate.get("uw_course_id")
            if cid:
                ids.add(cid)
    if req.decision is not None:
        ids.update(req.decision.uw_course_ids or [])
    return ids


def request_out(db: Session, req: models.TransferRequest) -> schemas.TransferRequestOut:
    """Build the full `TransferRequest` payload for one request."""
    ids = _course_ids(req)
    courses: dict[str, schemas.UwCourseOut] = {}
    if ids:
        rows = db.scalars(select(models.UwCourse).where(models.UwCourse.id.in_(ids))).all()
        courses = {row.id: schemas.UwCourseOut.model_validate(row) for row in rows}

    return schemas.TransferRequestOut(
        id=req.id,
        student_id=req.student_id,
        status=req.status,
        outside=schemas.OutsideCourseOut(
            school=req.outside_school,
            code=req.outside_code,
            title=req.outside_title,
            credits=req.outside_credits,
            term=req.outside_term,
        ),
        department=req.department,
        syllabus_text=req.syllabus_text,
        match=req.match.payload if req.match is not None else None,
        uw_courses=courses,
        info_request=req.info_request,
        forward_note=req.forward_note,
        decision=schemas.DecisionOut.model_validate(req.decision) if req.decision is not None else None,
        created_at=req.created_at,
        updated_at=req.updated_at,
        submitted_at=req.submitted_at,
    )


def request_list(db: Session, reqs: list[models.TransferRequest]) -> list[schemas.TransferRequestOut]:
    return [request_out(db, r) for r in reqs]
