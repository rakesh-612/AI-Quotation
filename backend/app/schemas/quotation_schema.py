# ============================================================
# quotation_schema.py
# Pydantic schemas for quotation APIs.
#
# FIX (H-6, H-8, and half of M-4/M-5): most of this app's business rules
# used to be enforced in React - Math.max(0, ...) on an input, a `canSave`
# flag on a button - and nowhere else. The frontend is a UX affordance; the
# schema is the contract. Anything that reaches the API directly (Postman,
# a second client, a replayed request) bypassed all of it.
#
# Moving the rules here fixes four review findings at once and documents the
# API in the generated OpenAPI spec for free.
# ============================================================

from datetime import datetime
from enum import Enum

from pydantic import BaseModel, Field


class QuotationStatus(str, Enum):
    """
    The only statuses a quotation may hold.

    FIX (H-8): `PATCH /quotations/{id}/status?status=banana` used to return
    200 and persist "banana". dashboard/status-summary only counts the four
    known values, so such a quotation vanished from every status count while
    still contributing to total revenue, and the UI's
    `STATUS_STYLES[status] ?? STATUS_STYLES.draft` rendered it as a draft.
    FastAPI now returns a 422 listing the permitted values instead.
    """

    draft = "draft"
    sent = "sent"
    approved = "approved"
    rejected = "rejected"


class QuotationItemCreate(BaseModel):

    product_id: int

    # gt=0: a zero or negative quantity is never meaningful and used to be
    # accepted, producing a zero or negative line total.
    quantity: int = Field(gt=0, description="Must be at least 1")


class QuotationCreate(BaseModel):

    customer_id: int

    # ge=0 bounds the discount from below; the subtotal-relative upper bound
    # can't live here (the schema can't see the subtotal) and is enforced in
    # the route - see create_quotation.
    discount: float = Field(default=0, ge=0)

    tax: float = Field(default=18, ge=0, le=100)

    # min_length=1: an empty items list used to create a quotation with no
    # lines, a zero total, and a consumed quotation number.
    items: list[QuotationItemCreate] = Field(min_length=1)

    # Optional; if omitted, the create route defaults this to 15 days from
    # creation (see quotation.py).
    valid_until: datetime | None = None


class QuotationUpdate(BaseModel):

    status: QuotationStatus | None = None

    discount: float | None = Field(default=None, ge=0)

    tax: float | None = Field(default=None, ge=0, le=100)

    valid_until: datetime | None = None


class QuotationItemResponse(BaseModel):
    """
    A single line item, including the name/HSN/GST snapshot taken at
    creation time (see quotation_item.py) so the display never degrades to
    "Product #12" after a product is renamed or deleted.
    """

    id: int
    quotation_id: int
    product_id: int | None = None
    product_name: str | None = None
    hsn_code: str | None = None
    gst_rate: float | None = None
    quantity: int
    unit_price: float
    line_total: float

    class Config:
        from_attributes = True


class QuotationResponse(BaseModel):

    id: int

    quotation_number: str

    customer_id: int

    # FIX (M-5): four screens fetched the entire customer catalogue with
    # `limit: 1000` just to turn this id into a name. Returning the name on
    # the quotation itself removes that round trip completely.
    customer_name: str | None = None

    subtotal: float

    tax: float

    discount: float

    grand_total: float

    status: str

    valid_until: datetime | None = None

    created_at: datetime | None = None

    class Config:
        from_attributes = True


class PaginatedQuotations(BaseModel):
    """
    FIX (M-3): the list endpoints returned a bare array, so the UI inferred
    "is there a next page?" by requesting limit+1 rows and counting them -
    then measured that count *after* applying a client-side filter, which
    made the Next button wrong whenever the filter dropped rows. Returning a
    real total lets the UI render honest pagination.
    """

    items: list[QuotationResponse]
    total: int
    page: int
    limit: int
