"""Per-request access control (T8.3).

Role checks in `deps.py` say who may call an endpoint. These functions say
whose *rows* they may touch, which is the half that actually keeps one
student's syllabus away from another student.

Every rule is stated once, here, and both the read paths and the write paths
call it. A reviewer asking "can a department approver read a draft?" has one
function to read, not six routes.
"""

from __future__ import annotations

from fastapi import HTTPException, status

from .. import models

# A student has not sent these to anyone yet, so nobody else may read them.
PRIVATE_TO_STUDENT = {"draft", "needs_info"}

# What staff triage: sent for review, or saved without an AI suggestion.
STAFF_QUEUE = {"in_staff_review", "ai_pending"}

NOT_FOUND = HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="That request does not exist.")


def can_view(user: models.User, req: models.TransferRequest) -> bool:
    """True when `user` may read `req`."""
    if user.role == "admin":
        return True
    if user.role == "student":
        return req.student_user_id == user.id
    if user.role == "staff":
        # Staff see anything that has left the student's hands, including
        # decided requests, because they answer questions about outcomes.
        return req.status not in PRIVATE_TO_STUDENT
    if user.role == "department":
        # A department approver sees only their own department, and only once
        # staff have forwarded it or it has been decided. `department_code` is
        # set on the account, never taken from the request, so it cannot be
        # widened by anything the caller sends.
        if req.department != (user.department_code or ""):
            return False
        return req.status in {"with_department", "decided"}
    return False


def get_viewable(db, user: models.User, request_id: int) -> models.TransferRequest:
    """Load a request this user may read, or raise 404.

    404 and not 403 on purpose: a 403 would confirm that a request with this id
    exists and belongs to someone else, which is information the caller has not
    earned.
    """
    req = db.get(models.TransferRequest, request_id)
    if req is None or not can_view(user, req):
        raise NOT_FOUND
    return req


def assert_student_may_edit(req: models.TransferRequest) -> None:
    """A student may change a request only before it is under official review."""
    if req.status not in PRIVATE_TO_STUDENT:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This request is being reviewed and can no longer be changed.",
        )


def assert_department_may_decide(user: models.User, req: models.TransferRequest) -> None:
    """Department approvers decide only `with_department` requests in their own department."""
    if req.department != (user.department_code or ""):
        raise NOT_FOUND
    if req.status != "with_department":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This request is not waiting for a department decision.",
        )


def assert_staff_may_route(req: models.TransferRequest) -> None:
    """Staff may only act on a request that is actually sitting in their queue.

    Without this, a staff member could forward a request that a department has
    already decided, or one still in a student's drafts, and quietly move it
    backwards through the workflow.
    """
    if req.status not in STAFF_QUEUE:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This request is not waiting for staff.",
        )
