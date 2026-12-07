"""Authentication and role dependencies.

Every route in this application depends on exactly one of the guards below.
That is deliberate: there is no "public by default" route that someone could
add without noticing, because `main.py` mounts no router that lacks a guard,
and the three role guards are the only way to obtain a `User`.

T8 asks that each role reach only its own data. Two layers do that:

1. **This module** decides whether the caller may use an endpoint at all.
2. **`services.access`** decides whether they may touch a *particular* request.

A role check alone is not access control: staff may list the queue, but that
does not mean any staff member may read a draft a student has not sent yet.
"""

from __future__ import annotations

from collections.abc import Callable
from datetime import UTC, datetime
from typing import Annotated

from fastapi import Cookie, Depends, HTTPException, status
from sqlalchemy.orm import Session

from . import models
from .db import get_db
from .security import SESSION_COOKIE

_UNAUTHENTICATED = HTTPException(
    status_code=status.HTTP_401_UNAUTHORIZED,
    detail="Please sign in to continue.",
)


def current_user(
    db: Annotated[Session, Depends(get_db)],
    cb_session: Annotated[str | None, Cookie(alias=SESSION_COOKIE)] = None,
) -> models.User:
    """Resolve the signed-in user, or 401.

    An expired row is deleted as it is found, so expiry is enforced on read and
    the table does not need a sweeper job.
    """
    if not cb_session:
        raise _UNAUTHENTICATED
    row = db.get(models.AuthSession, cb_session)
    if row is None:
        raise _UNAUTHENTICATED
    if row.expires_at < datetime.now(UTC).replace(tzinfo=None):
        db.delete(row)
        db.commit()
        raise _UNAUTHENTICATED
    return row.user


def require_roles(*roles: str) -> Callable[..., models.User]:
    """Build a dependency that admits only the named roles.

    The message deliberately does not say which role *would* work: that would
    describe the shape of the system to someone probing it.
    """

    def guard(user: Annotated[models.User, Depends(current_user)]) -> models.User:
        if user.role not in roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your account cannot do that.",
            )
        return user

    return guard


student_only = require_roles("student")
staff_only = require_roles("staff")
department_only = require_roles("department")
admin_only = require_roles("admin")


# Annotated aliases. Declaring the dependency in the type rather than in a
# default keeps every route signature free of a mutable-looking default, which
# is both current FastAPI style and what stops ruff's B008 firing on all of
# them. There is one alias per role, so a route's signature names the role it
# admits.
DbSession = Annotated[Session, Depends(get_db)]
CurrentUser = Annotated[models.User, Depends(current_user)]
StudentUser = Annotated[models.User, Depends(student_only)]
StaffUser = Annotated[models.User, Depends(staff_only)]
DepartmentUser = Annotated[models.User, Depends(department_only)]
AdminUser = Annotated[models.User, Depends(admin_only)]
