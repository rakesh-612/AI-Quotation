# ============================================================
# company_settings_model.py
# ORM model representing the 'company_settings' table.
# One row per user - the company profile shown/edited on the Settings page,
# plus per-user privacy preferences.
# ============================================================

from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey
from datetime import datetime, timezone

from app.database.base import Base


class CompanySettings(Base):
    """
    ORM model for the 'company_settings' table.

    One row per user (created_by is unique). Created lazily on first GET
    if it doesn't exist yet, rather than requiring a separate "create"
    step - see settings_router.py's get_settings route, which handles the
    concurrent-first-load race (M-11) by catching IntegrityError and
    re-reading rather than 500ing.
    """

    __tablename__ = "company_settings"

    id = Column(Integer, primary_key=True, index=True)

    company_name = Column(String, nullable=True)
    gstin = Column(String, nullable=True)
    address = Column(String, nullable=True)
    logo_url = Column(String, nullable=True)

    # FIX (M-13): the AI chat ships a snapshot of the user's real business
    # data - customer company names, quotation totals, all-time revenue -
    # to a third-party LLM on every message. That grounding is genuinely
    # useful, but a business that doesn't want its records leaving its own
    # infrastructure previously had no way to opt out short of not using
    # the chat at all. This toggle lets them keep the chat for drafting and
    # GST questions with the snapshot switched off. Defaults to on so
    # existing behaviour is unchanged.
    ai_grounding_enabled = Column(
        Boolean, nullable=False, default=True, server_default="1"
    )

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
