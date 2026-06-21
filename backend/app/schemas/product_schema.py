# ============================================================
# product_schema.py
# Pydantic schemas for Product APIs.
# ============================================================

from pydantic import BaseModel


class ProductCreate(BaseModel):
    """
    Request schema for creating a Product.
    """

    name: str
    description: str | None = None
    category: str | None = None
    unit: str | None = None
    unit_price: float
    hsn_code: str | None = None
    gst_rate: float | None = 18.0


class ProductUpdate(BaseModel):
    """
    Request schema for updating a Product.
    All fields are optional.
    """

    name: str | None = None
    description: str | None = None
    category: str | None = None
    unit: str | None = None
    unit_price: float | None = None
    hsn_code: str | None = None
    gst_rate: float | None = None


class ProductResponse(BaseModel):
    """
    Response schema returned by Product APIs.
    """

    id: int
    name: str
    description: str | None = None
    category: str | None = None
    unit: str | None = None
    unit_price: float
    hsn_code: str | None = None
    gst_rate: float | None = None

    class Config:
        from_attributes = True
