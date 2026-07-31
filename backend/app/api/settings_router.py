# ============================================================
# settings_router.py
# Company settings (profile + preferences) API - one row per user.
# ============================================================

import logging

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from app.database.database import get_db
from app.models.company_settings_model import CompanySettings
from app.schemas.settings_schema import SettingsUpdate, SettingsResponse
from app.services.auth_service import get_current_user
from app.models.user import User

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/settings", tags=["Settings"])


def _get_or_create(db: Session, user_id: int) -> CompanySettings:
    """
    Fetch the user's settings row, creating it lazily if absent.

    FIX (M-11): created_by is unique, and this row is created on first GET.
    Two simultaneous first-loads (React StrictMode double-invokes effects in
    dev, two tabs or a double-click do it in prod) both saw None and both
    inserted, and the loser hit a UniqueViolation -> 500. We now catch the
    IntegrityError, roll back, and re-read the row the winner just wrote.
    """
    settings = db.query(CompanySettings).filter(
        CompanySettings.created_by == user_id
    ).first()
    if settings:
        return settings

    settings = CompanySettings(created_by=user_id)
    db.add(settings)
    try:
        db.commit()
        db.refresh(settings)
    except IntegrityError:
        db.rollback()  # another request won the race
        settings = db.query(CompanySettings).filter(
            CompanySettings.created_by == user_id
        ).first()
    return settings


@router.get("/", response_model=SettingsResponse)
def get_settings(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return _get_or_create(db, current_user.id)


@router.put("/", response_model=SettingsResponse)
def update_settings(
    data: SettingsUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    settings = _get_or_create(db, current_user.id)

    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(settings, key, value)

    db.commit()
    db.refresh(settings)
    return settings
