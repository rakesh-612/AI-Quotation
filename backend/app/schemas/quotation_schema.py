# ============================================================
# quotation_schema.py
# Pydantic schemas for quotation APIs.
# ============================================================

from datetime import datetime

from pydantic import BaseModel


class QuotationItemCreate(BaseModel):

    product_id: int

    quantity: int


class QuotationCreate(BaseModel):

    customer_id: int

    discount: float = 0

    tax: float = 18

    items: list[QuotationItemCreate]


class QuotationUpdate(BaseModel):

    status: str | None = None

    discount: float | None = None

    tax: float | None = None


class QuotationResponse(BaseModel):

    id: int

    quotation_number: str

    customer_id: int

    subtotal: float

    tax: float

    discount: float

    grand_total: float

    status: str

    # NEW — was on the Quotation ORM model all along but never exposed via
    # the API, so the frontend had no way to show a created date without
    # this. from_attributes picks it up automatically from the ORM object.
    created_at: datetime | None = None

    class Config:
        from_attributes = True