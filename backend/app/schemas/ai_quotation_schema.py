# ============================================================
# ai_quotation_schema.py
# Pydantic schemas for AI quotation generation.
# ============================================================

from pydantic import BaseModel, Field

# Bound the free-text requirement so a single request cannot be used to
# push an unbounded prompt (and an unbounded bill) through to Groq.
MAX_REQUIREMENT_CHARS = 4_000


class AIQuotationRequest(BaseModel):

    requirement: str = Field(min_length=1, max_length=MAX_REQUIREMENT_CHARS)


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
