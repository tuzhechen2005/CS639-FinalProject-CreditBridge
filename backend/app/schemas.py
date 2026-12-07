"""Request and response bodies.

Every shape here mirrors a type in `frontend/src/types/request.ts`. The screens
were written against those types before the backend existed, so this module is
the contract that lets `VITE_USE_REAL_API=true` work without touching a single
component.

Datetimes are stored naive-UTC (see `models.utcnow`) and serialised with a
trailing `Z`, which is what `new Date(...)` in the browser expects.
"""

from __future__ import annotations

from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, field_serializer

Outcome = Literal["equivalent", "elective_credit", "no_match", "not_approved"]
RequestStatus = Literal["draft", "needs_info", "ai_pending", "in_staff_review", "with_department", "decided"]
Actor = Literal["student", "staff", "department", "system"]
AuditAction = Literal["submitted", "forwarded", "info_requested", "decided"]
DecidedBy = Literal["staff", "department"]

# Bounds on free text. These are the only places a user controls a string that
# is stored or shown to someone else, so each one is capped. The syllabus is
# capped again, lower, inside the matching module.
ShortText = Annotated[str, Field(min_length=1, max_length=255)]
NoteText = Annotated[str, Field(min_length=1, max_length=4000)]


def _z(value: datetime | None) -> str | None:
    """Serialise a naive-UTC datetime the way the browser reads it."""
    return None if value is None else value.isoformat() + "Z"


class Base(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# --- auth -------------------------------------------------------------------


class LoginInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: Annotated[str, Field(min_length=3, max_length=255)]
    # No min_length: a validation error on this field would be echoed back in
    # FastAPI's 422 body, and the offending value is the password.
    password: str


class MeOut(Base):
    id: int
    email: str
    name: str
    role: Literal["student", "staff", "department", "admin"]
    student_id: str | None = None
    department_code: str | None = None


# --- catalog ----------------------------------------------------------------


class UwCourseOut(Base):
    id: str
    title: str
    cross_listed_ids: list[str] = []
    min_credits: float = 0
    max_credits: float = 0


class CatalogDepartmentOut(Base):
    code: str
    name: str
    loaded: bool
    course_count: int
    retrieved_at: datetime | None = None
    indexed_at: datetime | None = None

    @field_serializer("retrieved_at", "indexed_at")
    def _ser(self, v: datetime | None, _info) -> str | None:
        return _z(v)


# --- requests ---------------------------------------------------------------


class OutsideCourseIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    school: ShortText
    code: ShortText
    title: ShortText
    credits: Annotated[float, Field(ge=0, le=20)]
    term: ShortText


class OutsideCourseOut(BaseModel):
    school: str
    code: str
    title: str
    credits: float
    term: str


class RequestInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    outside: OutsideCourseIn
    department: ShortText
    # The lower bound mirrors matching.service.MIN_SYLLABUS_CHARS so an obviously
    # empty syllabus is refused here, before any model call is attempted.
    syllabus_text: Annotated[str, Field(min_length=20, max_length=50_000)]


class DecisionOut(Base):
    outcome: Outcome
    uw_course_ids: list[str]
    note: str
    decided_by: DecidedBy
    decided_at: datetime
    reused: bool = False

    @field_serializer("decided_at")
    def _ser(self, v: datetime, _info) -> str:
        return _z(v)


class TransferRequestOut(BaseModel):
    id: int
    student_id: str
    status: RequestStatus
    outside: OutsideCourseOut
    department: str
    syllabus_text: str
    match: dict | None = None
    uw_courses: dict[str, UwCourseOut] = {}
    info_request: str | None = None
    forward_note: str | None = None
    decision: DecisionOut | None = None
    created_at: datetime
    updated_at: datetime
    submitted_at: datetime | None = None

    @field_serializer("created_at", "updated_at", "submitted_at")
    def _ser(self, v: datetime | None, _info) -> str | None:
        return _z(v)


class ForwardInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    note: NoteText


class InfoRequestInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    message: NoteText


class DecisionInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    outcome: Outcome
    uw_course_ids: list[Annotated[str, Field(max_length=40)]] = []
    note: NoteText
    save_rule: bool = False


# --- admin ------------------------------------------------------------------


class EquivalencyRuleOut(Base):
    id: int
    school: str
    outside_code: str
    outside_title: str
    outcome: Outcome
    uw_course_ids: list[str]
    saved_by: DecidedBy
    saved_at: datetime
    expires_at: datetime

    @field_serializer("saved_at", "expires_at")
    def _ser(self, v: datetime, _info) -> str:
        return _z(v)


class AuditAiOut(BaseModel):
    outcome: str | None = None
    uw_course_id: str | None = None
    confidence: float | None = None


class AuditDecisionOut(BaseModel):
    outcome: Outcome
    uw_course_ids: list[str]


class AuditEventOut(Base):
    id: int
    at: datetime
    request_id: int
    course: str
    actor: Actor
    action: AuditAction
    ai: AuditAiOut | None = None
    decision: AuditDecisionOut | None = None
    note: str | None = None

    @field_serializer("at")
    def _ser(self, v: datetime, _info) -> str:
        return _z(v)
