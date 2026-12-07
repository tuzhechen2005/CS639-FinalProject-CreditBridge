"""Sign in, sign out, and "who am I".

The session token travels in an HttpOnly cookie, so no script in the page can
read it even if a stored syllabus ever managed to inject one. `SameSite=Lax`
keeps it off cross-site form posts.

`secure` is not set, because the course deployment is served over plain HTTP at
a bare IP where a Secure cookie would simply never be sent. That is recorded as
an accepted risk in docs/threat-model.md rather than quietly ignored; with TLS
in front, this becomes a one-line change.
"""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, Response, status

from .. import models, schemas
from ..deps import CurrentUser, DbSession
from ..security import SESSION_COOKIE, SESSION_TTL, new_session_token, verify_password

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/login", response_model=schemas.MeOut)
def login(body: schemas.LoginInput, response: Response, db: DbSession) -> models.User:
    """Exchange an email and password for a session cookie.

    The same message is returned whether the email is unknown or the password is
    wrong, so the endpoint cannot be used to find out which accounts exist. The
    password is verified even when no user matched, so the two paths take a
    similar amount of time.
    """
    email = body.email.strip().lower()
    user = db.query(models.User).filter(models.User.email == email).one_or_none()

    if user is None:
        # Dummy verify against a real hash, so a missing account does not return
        # measurably faster than a wrong password.
        verify_password(
            "$argon2id$v=19$m=65536,t=3,p=4$c29tZXNhbHRzb21lc2E$0000000000000000000000000000000000000000000",
            body.password,
        )
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Email or password is incorrect.")

    if not verify_password(user.password_hash, body.password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Email or password is incorrect.")

    token = new_session_token()
    db.add(
        models.AuthSession(
            token=token,
            user_id=user.id,
            expires_at=models.utcnow() + SESSION_TTL,
        )
    )
    db.commit()

    response.set_cookie(
        SESSION_COOKIE,
        token,
        max_age=int(SESSION_TTL.total_seconds()),
        httponly=True,
        samesite="lax",
        path="/",
    )
    return user


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    response: Response,
    db: DbSession,
    user: CurrentUser,
) -> None:
    """End every session for this user and clear the cookie.

    All of them, not just the current one: "sign me out" on a shared machine
    should not leave another browser signed in as the same person.
    """
    db.query(models.AuthSession).filter(models.AuthSession.user_id == user.id).delete()
    db.commit()
    response.delete_cookie(SESSION_COOKIE, path="/")


@router.get("/me", response_model=schemas.MeOut)
def me(user: CurrentUser) -> models.User:
    """The signed-in user. The screens use `role` to choose what to render."""
    return user
