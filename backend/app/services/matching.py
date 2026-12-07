"""The seam between the application and the AI matching module (B10, B15).

`app.matching.service.match_course` is the only entry point into the model, and
this is the only module that calls it. Everything the rest of the backend knows
about the AI it learns from a `MatchRecord` row.

Failure handling (T4.4) is the whole point of this file:

- `InvalidMatchInput` is the student's problem and they can fix it, so it
  becomes a 422 carrying the module's own message.
- `MatchingUnavailable` is our problem and they cannot fix it, so the request is
  **saved anyway** with status `ai_pending` and routed to staff, who can decide
  it by hand. Losing a student's typed syllabus because a model timed out would
  be the worst possible failure mode here.
- Anything else escaping the module is a bug in it. It is caught and treated as
  unavailable rather than allowed to 500, for the same reason: the student's
  work is already typed, and a crash would discard it.
"""

from __future__ import annotations

import logging

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from .. import models
from ..matching.errors import InvalidMatchInput, MatchingUnavailable
from ..matching.service import match_course

log = logging.getLogger(__name__)

AI_BUSY_MESSAGE = (
    "Our matching service is busy. Your request was saved and staff can still review it."
)


def _top(payload: dict) -> tuple[str | None, float | None]:
    """The best candidate's id and confidence, for the denormalised columns."""
    candidates = payload.get("candidates") or []
    if not candidates:
        return None, None
    best = candidates[0]
    return best.get("uw_course_id"), best.get("confidence")


def run_match(db: Session, req: models.TransferRequest) -> bool:
    """Match `req`, store the result, and set its status.

    Returns True when the model answered, False when it was unavailable. The
    caller does not need to care which: the request is saved either way.

    Raises:
        HTTPException: 422, when the input cannot be matched at all.
    """
    try:
        result = match_course(req.syllabus_text, req.department)
    except InvalidMatchInput as exc:
        # The module's message names the actual problem (unsupported department,
        # syllabus too short or too long), so it is safe and useful to show.
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
    except MatchingUnavailable as exc:
        log.warning("matching unavailable for request %s: %s", req.id, exc)
        _clear_match(db, req)
        req.status = "ai_pending"
        return False
    except Exception:
        log.exception("unexpected error from match_course for request %s", req.id)
        _clear_match(db, req)
        req.status = "ai_pending"
        return False

    payload = result.model_dump(mode="json")
    top_id, top_confidence = _top(payload)

    _clear_match(db, req)
    db.add(
        models.MatchRecord(
            request_id=req.id,
            payload=payload,
            recommendation=payload.get("recommendation", "insufficient_info"),
            top_uw_course_id=top_id,
            top_confidence=top_confidence,
            needs_manual_review=bool(payload.get("needs_manual_review", False)),
            model=str(payload.get("model", "")),
        )
    )
    # Back to `draft`: a re-match on a `needs_info` request means the student
    # answered staff's question, so it returns to their hands to send again.
    req.status = "draft"
    return True


def _clear_match(db: Session, req: models.TransferRequest) -> None:
    """Drop any previous suggestion so a re-match cannot leave two rows.

    The audit log already holds a snapshot of the old suggestion, so nothing a
    reviewer saw is lost by deleting it here.
    """
    if req.match is not None:
        db.delete(req.match)
        db.flush()
        req.match = None
