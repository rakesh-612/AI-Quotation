# ============================================================
# company_settings.py
# ORM model representing the 'company_settings' table.
# One row per user — the company profile shown/edited on the Settings page.
#
# NEW (Point 10, enhancement 2/4) — previously the Settings page only
# persisted to localStorage (see Settings.js), meaning the company profile
# never synced across devices/browsers and was lost on cache clear. This
# gives it a real backend home, same pattern as every other model here.
# ============================================================

from sqlalchemy import Column, Integer, String, DateTime, ForeignKey
from datetime import datetime, timezone

from app.database.base import Base


class CompanySettings(Base):
    """
    ORM model for the 'company_settings' table.

    One row per user (created_by is unique). Created lazily on first GET
    if it doesn't exist yet, rather than requiring a separate "create"
    step — see settings.py's get_settings route.
    """

    __tablename__ = "company_settings"

    id = Column(Integer, primary_key=True, index=True)

    company_name = Column(String, nullable=True)
    gstin = Column(String, nullable=True)
    address = Column(String, nullable=True)
    logo_url = Column(String, nullable=True)

    # One settings record per user.
    created_by = Column(Integer, ForeignKey("users.id"), unique=True, nullable=False)

    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc)
    )
    updated_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )