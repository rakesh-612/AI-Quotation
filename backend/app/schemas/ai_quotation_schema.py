# ============================================================
# ai_quotation_schema.py
# Pydantic schemas for AI quotation generation.
# ============================================================

from pydantic import BaseModel


class AIQuotationRequest(BaseModel):

    requirement: str


class AIQuotationItemResponse(BaseModel):

    product_id: int

    product_name: str

    quantity: int

    unit_price: float

    line_total: float


class AIQuotationResponse(BaseModel):

    items: list[AIQuotationItemResponse]

    subtotal: float

    discount: float

    tax: float

    grand_total: float

    unmatched_products: list[str] = []   # NEW — was being silently stripped
