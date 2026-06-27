# ============================================================
# settings_router.py
# Handles the company settings (profile) API — one row per user.
# ============================================================

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database.database import get_db
from app.models.company_settings_model import CompanySettings
from app.schemas.settings_schema import SettingsUpdate, SettingsResponse
from app.services.auth_service import get_current_user
from app.models.user import User

router = APIRouter(prefix="/settings", tags=["Settings"])


@router.get("/", response_model=SettingsResponse)
def get_settings(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """
    Returns the current user's company settings. Lazily creates an empty
    row on first access instead of requiring a separate "create" step —
    every user implicitly has settings, they're just blank until filled in.
    """

    settings = db.query(CompanySettings).filter(
        CompanySettings.created_by == current_user.id
    ).first()

    if not settings:
        settings = CompanySettings(created_by=current_user.id)
        db.add(settings)
        db.commit()
        db.refresh(settings)

    return settings


@router.put("/", response_model=SettingsResponse)
def update_settings(
    data: SettingsUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Upserts the current user's company settings — creates the row if it
    doesn't exist yet (e.g. user goes straight to editing without a prior
    GET), otherwise updates only the fields provided.
    """

    settings = db.query(CompanySettings).filter(
        CompanySettings.created_by == current_user.id
    ).first()

    if not settings:
        settings = CompanySettings(created_by=current_user.id)
        db.add(settings)

    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(settings, key, value)

    db.commit()
    db.refresh(settings)

    return settings