"""The CreditBridge data model.

Nine tables. The shapes mirror `frontend/src/types/request.ts`, which the
screens were built against, so the API can hand the frontend what it already
expects without a translation layer in the browser.

Two conventions worth knowing before reading:

- **Lists of course ids are stored as JSON**, not as a join table. A decision's
  `uw_course_ids` is a short, ordered, write-once list that is only ever read
  back whole; a join table would add a query and buy nothing. `MatchResult` is
  stored as JSON for a stronger reason: it is the model's output, and the
  matching module owns its schema (`app/matching/schema.py`). Giving it columns
  here would mean a schema change in this file every time that module changes a
  field.
- **No real personal data** (T4). A student is identified by a synthetic
  `student_id` such as `S-20931`; staff and department screens show only that.
  Real names exist on `users` for sign-in and are never returned by a queue
  endpoint.
"""

from __future__ import annotations

from datetime import UTC, datetime

from sqlalchemy import JSON, Boolean, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base

# --- vocabularies -----------------------------------------------------------
# Kept as plain strings rather than SQL ENUMs: adding a value to a MySQL ENUM is
# a schema migration, and these are checked in the Pydantic layer anyway, which
# is where a bad value should be rejected.

ROLES = ("student", "staff", "department", "admin")

REQUEST_STATUSES = (
    "draft",
    "needs_info",
    "ai_pending",
    "in_staff_review",
    "with_department",
    "decided",
)

OUTCOMES = ("equivalent", "elective_credit", "no_match", "not_approved")

AUDIT_ACTIONS = ("submitted", "forwarded", "info_requested", "decided")


def utcnow() -> datetime:
    """Timezone-aware UTC now. Stored naive; every API response re-attaches UTC."""
    return datetime.now(UTC).replace(tzinfo=None)


class User(Base):
    """A person who can sign in. One of four roles (T4 asks for three)."""

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    role: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)

    # Only for role="student": the synthetic id the staff screens display.
    student_id: Mapped[str | None] = mapped_column(String(20), nullable=True, index=True)
    # Only for role="department": which department's queue this approver sees.
    # This single column is what stops one department reading another's requests.
    department_code: Mapped[str | None] = mapped_column(String(40), nullable=True, index=True)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)

    requests: Mapped[list[TransferRequest]] = relationship(back_populates="student")


class AuthSession(Base):
    """A signed-in browser session, keyed by an opaque random token.

    A server-side session table rather than a self-contained token: signing out,
    and revoking a session, then both take effect immediately. The cookie holds
    only the token, so it is worthless without this row.
    """

    __tablename__ = "auth_sessions"

    token: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)

    user: Mapped[User] = relationship()


class CatalogDepartment(Base):
    """One UW department whose catalog has been loaded for retrieval."""

    __tablename__ = "catalog_departments"

    code: Mapped[str] = mapped_column(String(40), primary_key=True)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    loaded: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    course_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    retrieved_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    indexed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)


class UwCourse(Base):
    """A UW-Madison course, as scraped from guide.wisc.edu into the catalog.

    The primary key is the catalog id itself ("COMP SCI 300") because that is
    what the matching module returns and what every decision refers to.
    """

    __tablename__ = "uw_courses"

    id: Mapped[str] = mapped_column(String(40), primary_key=True)
    department_code: Mapped[str] = mapped_column(
        ForeignKey("catalog_departments.code"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    cross_listed_ids: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    min_credits: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    max_credits: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)


class TransferRequest(Base):
    """One student's request to transfer one outside course.

    The outside course is five columns rather than its own table: it is typed
    fresh on every request, is never shared between requests, and has no
    identity of its own.
    """

    __tablename__ = "transfer_requests"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    student_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    student_id: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(24), nullable=False, index=True)

    outside_school: Mapped[str] = mapped_column(String(160), nullable=False)
    outside_code: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    outside_title: Mapped[str] = mapped_column(String(255), nullable=False)
    outside_credits: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    outside_term: Mapped[str] = mapped_column(String(40), nullable=False)

    department: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    syllabus_text: Mapped[str] = mapped_column(Text, nullable=False)

    info_request: Mapped[str | None] = mapped_column(Text, nullable=True)
    forward_note: Mapped[str | None] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow, nullable=False)
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    student: Mapped[User] = relationship(back_populates="requests")
    match: Mapped[MatchRecord | None] = relationship(
        back_populates="request", uselist=False, cascade="all, delete-orphan"
    )
    decision: Mapped[Decision | None] = relationship(
        back_populates="request", uselist=False, cascade="all, delete-orphan"
    )

    @property
    def course_label(self) -> str:
        """`CSC 211 - Data Structures`, the one-line form the audit log shows."""
        return f"{self.outside_code} - {self.outside_title}"


class MatchRecord(Base):
    """The AI's suggestion for one request.

    `payload` is the whole `MatchResult` as the matching module produced it. The
    four scalar columns beside it are denormalised copies used for filtering and
    for the audit log, so that listing flagged requests does not mean parsing
    every JSON blob in the table.
    """

    __tablename__ = "match_records"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    request_id: Mapped[int] = mapped_column(
        ForeignKey("transfer_requests.id", ondelete="CASCADE"), nullable=False, unique=True, index=True
    )
    payload: Mapped[dict] = mapped_column(JSON, nullable=False)

    recommendation: Mapped[str] = mapped_column(String(24), nullable=False)
    top_uw_course_id: Mapped[str | None] = mapped_column(String(40), nullable=True)
    top_confidence: Mapped[float | None] = mapped_column(Float, nullable=True)
    needs_manual_review: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
    model: Mapped[str] = mapped_column(String(120), nullable=False, default="")

    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)

    request: Mapped[TransferRequest] = relationship(back_populates="match")


class Decision(Base):
    """The human decision on a request. The AI never writes this table."""

    __tablename__ = "decisions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    request_id: Mapped[int] = mapped_column(
        ForeignKey("transfer_requests.id", ondelete="CASCADE"), nullable=False, unique=True, index=True
    )
    outcome: Mapped[str] = mapped_column(String(24), nullable=False)
    uw_course_ids: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    note: Mapped[str] = mapped_column(Text, nullable=False)
    decided_by: Mapped[str] = mapped_column(String(20), nullable=False)
    decided_by_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    decided_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    # True when this decision was copied from a saved EquivalencyRule rather
    # than typed by the person deciding. Shown to the student, so they can see
    # the ruling was precedent and not a fresh judgement.
    reused: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    request: Mapped[TransferRequest] = relationship(back_populates="decision")


class EquivalencyRule(Base):
    """A decision saved for reuse on later requests for the same outside course.

    Matched on (school, outside_code) case-insensitively, which is why both are
    stored already upper-cased by the service layer.
    """

    __tablename__ = "equivalency_rules"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    school: Mapped[str] = mapped_column(String(160), nullable=False, index=True)
    outside_code: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    outside_title: Mapped[str] = mapped_column(String(255), nullable=False)
    outcome: Mapped[str] = mapped_column(String(24), nullable=False)
    uw_course_ids: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    saved_by: Mapped[str] = mapped_column(String(20), nullable=False)
    saved_by_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    saved_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)


class AuditEvent(Base):
    """Append-only log of who did what to a request, beside what the AI said.

    Nothing updates or deletes a row here. The `ai` column records the model's
    suggestion *as it stood at that moment*, so a later re-match cannot rewrite
    the record of what a reviewer was actually looking at when they decided.
    """

    __tablename__ = "audit_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False, index=True)
    request_id: Mapped[int] = mapped_column(ForeignKey("transfer_requests.id"), nullable=False, index=True)
    course: Mapped[str] = mapped_column(String(300), nullable=False)
    actor: Mapped[str] = mapped_column(String(20), nullable=False)
    actor_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    action: Mapped[str] = mapped_column(String(24), nullable=False, index=True)
    ai: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    decision: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
