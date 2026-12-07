"""Password hashing and session tokens.

Argon2id is used rather than a hand-rolled SHA scheme: it is memory-hard, the
library picks and stores its own parameters inside the hash string, and it
re-hashes transparently when those parameters change. The project stores only
synthetic accounts, but a weak hash here would still be the kind of finding the
threat model is supposed to catch.
"""

from __future__ import annotations

import secrets
from datetime import timedelta

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError

SESSION_TTL = timedelta(hours=12)
"""How long a sign-in lasts. Short enough that a forgotten session on a shared
lab machine expires the same day."""

SESSION_COOKIE = "cb_session"

_hasher = PasswordHasher()


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password_hash: str, password: str) -> bool:
    """True when the password matches. Never raises, so callers cannot leak the
    difference between a malformed hash and a wrong password."""
    try:
        return _hasher.verify(password_hash, password)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def new_session_token() -> str:
    """256 bits from the OS CSPRNG. Opaque: it carries no user information."""
    return secrets.token_urlsafe(32)
