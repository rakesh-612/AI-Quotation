# ============================================================
# settings_schema.py
# Pydantic schemas for the company settings API.
# ============================================================

from datetime import datetime

from pydantic import BaseModel


class SettingsUpdate(BaseModel):
    """
    All fields optional — the Settings page sends whatever it has, and a
    partial save (e.g. just updating the logo URL) shouldn't require
    resending every other field.
    """

    company_name: str | None = None
    gstin: str | None = None
    address: str | None = None
    logo_url: str | None = None


class SettingsResponse(BaseModel):

    id: int
    company_name: str | None = None
    gstin: str | None = None
    address: str | None = None
    logo_url: str | None = None
    updated_at: datetime | None = None

    class Config:
        from_attributes = True