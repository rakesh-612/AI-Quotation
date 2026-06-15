# ============================================================
# product_schema.py
# Pydantic schemas for Product APIs.
# ============================================================

from pydantic import BaseModel


class ProductCreate(BaseModel):

    """
    Request schema for creating a Product.

    Fields:
        name          (str)      — Product company name.
        description   (str)      — Product description.
        category      (str)      — Product category.
        unit          (str)      — Product unit.
        unit_price    (float)    — Product unit price.
    """

    name: str

    description: str | None = None

    category: str | None = None

    unit: str | None = None

    unit_price: float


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

    class Config:
        from_attributes = True
