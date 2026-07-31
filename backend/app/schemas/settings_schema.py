# ============================================================
# settings_schema.py
# Pydantic schemas for the company settings API.
# ============================================================

from datetime import datetime

from pydantic import BaseModel, Field


class SettingsUpdate(BaseModel):
    """
    All fields optional - the Settings page sends whatever it has, and a
    partial save (e.g. just updating the logo URL) shouldn't require
    resending every other field.
    """

    company_name: str | None = Field(default=None, max_length=255)
    gstin: str | None = Field(default=None, max_length=32)
    address: str | None = Field(default=None, max_length=512)
    logo_url: str | None = Field(default=None, max_length=1024)

    # See M-13 / company_settings_model.py - lets a user stop their real
    # business data being included in prompts sent to the third-party LLM.
    ai_grounding_enabled: bool | None = None


class SettingsResponse(BaseModel):

    id: int
    company_name: str | None = None
    gstin: str | None = None
    address: str | None = None
    logo_url: str | None = None
    ai_grounding_enabled: bool = True
    updated_at: datetime | None = None

    class Config:
        from_attributes = True
