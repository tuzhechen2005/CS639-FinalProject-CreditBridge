"""Administrator screens: catalog, flagged AI output, saved rules, audit log.

This is the oversight role. It is the only role that can read every request,
and the only one that can delete a saved rule, so it is also the role whose
actions matter most in the audit log.
"""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select

from .. import models, schemas
from ..deps import AdminUser, DbSession
from ..services import serialize
from ..services.catalog import reindex_department

router = APIRouter(prefix="/api/admin", tags=["admin"])


@router.get("/catalog", response_model=list[schemas.CatalogDepartmentOut])
def list_catalog(
    db: DbSession,
    _: AdminUser,
) -> list[models.CatalogDepartment]:
    """Every department catalog, loaded or not."""
    stmt = select(models.CatalogDepartment).order_by(models.CatalogDepartment.code)
    return list(db.scalars(stmt).all())


@router.post("/catalog/{code}/reindex", response_model=schemas.CatalogDepartmentOut)
def reindex_catalog(
    code: str,
    db: DbSession,
    _: AdminUser,
) -> models.CatalogDepartment:
    """Reload one department's course list and stamp it as re-indexed."""
    dept = reindex_department(db, code)
    db.commit()
    db.refresh(dept)
    return dept


@router.get("/flagged", response_model=list[schemas.TransferRequestOut])
def list_flagged(
    db: DbSession,
    _: AdminUser,
) -> list[schemas.TransferRequestOut]:
    """Requests whose AI output tripped a guardrail check.

    The flag comes from the matching module's own `needs_manual_review`, copied
    onto the match row when it was stored, so this is one indexed lookup rather
    than a scan over stored JSON.
    """
    stmt = (
        select(models.TransferRequest)
        .join(models.MatchRecord)
        .where(models.MatchRecord.needs_manual_review.is_(True))
        .order_by(models.TransferRequest.created_at.desc())
    )
    return serialize.request_list(db, list(db.scalars(stmt).all()))


@router.get("/rules", response_model=list[schemas.EquivalencyRuleOut])
def list_rules(
    db: DbSession,
    _: AdminUser,
) -> list[models.EquivalencyRule]:
    """Saved equivalency rules, newest first."""
    stmt = select(models.EquivalencyRule).order_by(models.EquivalencyRule.saved_at.desc())
    return list(db.scalars(stmt).all())


@router.delete("/rules/{rule_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_rule(
    rule_id: int,
    db: DbSession,
    _: AdminUser,
) -> None:
    """Retire a saved rule.

    Deleting a rule never touches the decisions that were already made from it:
    those are real decisions on real requests, and rewriting them would make the
    audit log a lie.
    """
    rule = db.get(models.EquivalencyRule, rule_id)
    if rule is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="That rule does not exist.")
    db.delete(rule)
    db.commit()


@router.get("/audit", response_model=list[schemas.AuditEventOut])
def list_audit(
    db: DbSession,
    _: AdminUser,
) -> list[models.AuditEvent]:
    """The audit log, newest first."""
    stmt = select(models.AuditEvent).order_by(models.AuditEvent.at.desc(), models.AuditEvent.id.desc())
    return list(db.scalars(stmt).all())
