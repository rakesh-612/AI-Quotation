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

    # NEW — optional; if omitted, the create route defaults this to 15
    # days from creation (see quotation.py).
    valid_until: datetime | None = None


class QuotationUpdate(BaseModel):

    status: str | None = None

    discount: float | None = None

    tax: float | None = None

    valid_until: datetime | None = None


class QuotationResponse(BaseModel):

    id: int

    quotation_number: str

    customer_id: int

    subtotal: float

    tax: float

    discount: float

    grand_total: float

    status: str

    valid_until: datetime | None = None

    created_at: datetime | None = None

    class Config:
        from_attributes = True