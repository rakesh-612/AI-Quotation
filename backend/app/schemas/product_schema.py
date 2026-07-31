# ============================================================
# product_schema.py
# Pydantic schemas for Product APIs.
# ============================================================

from pydantic import BaseModel, Field, field_validator

# The standard Indian GST slabs. Anything outside this set is almost
# certainly a typo or a bad client, so it's rejected rather than persisted.
GST_SLABS = (0.0, 5.0, 12.0, 18.0, 28.0)


def _blank_to_none(value):
    if isinstance(value, str) and not value.strip():
        return None
    return value


class ProductCreate(BaseModel):
    """
    Request schema for creating a Product.
    """

    name: str = Field(min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=1024)
    category: str | None = Field(default=None, max_length=128)
    unit: str | None = Field(default=None, max_length=32)

    # FIX (validation): unit_price had no bound at all, so a negative price
    # was accepted and flowed straight into every line total and the
    # dashboard revenue figure.
    unit_price: float = Field(ge=0)

    hsn_code: str | None = Field(default=None, max_length=32)
    gst_rate: float | None = 18.0

    @field_validator("description", "category", "unit", "hsn_code", mode="before")
    @classmethod
    def _empty_string_to_none(cls, v):
        return _blank_to_none(v)

    @field_validator("name", mode="before")
    @classmethod
    def _strip_name(cls, v):
        return v.strip() if isinstance(v, str) else v

    @field_validator("gst_rate")
    @classmethod
    def _valid_slab(cls, v):
        if v is None:
            return v
        if float(v) not in GST_SLABS:
            raise ValueError(
                f"gst_rate must be one of the standard GST slabs: "
                f"{', '.join(str(s) for s in GST_SLABS)}"
            )
        return float(v)


class ProductUpdate(BaseModel):
    """
    Request schema for updating a Product.
    All fields are optional.
    """

    name: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=1024)
    category: str | None = Field(default=None, max_length=128)
    unit: str | None = Field(default=None, max_length=32)
    unit_price: float | None = Field(default=None, ge=0)
    hsn_code: str | None = Field(default=None, max_length=32)
    gst_rate: float | None = None

    @field_validator("description", "category", "unit", "hsn_code", mode="before")
    @classmethod
    def _empty_string_to_none(cls, v):
        return _blank_to_none(v)

    @field_validator("name", mode="before")
    @classmethod
    def _strip_name(cls, v):
        return v.strip() if isinstance(v, str) else v

    @field_validator("gst_rate")
    @classmethod
    def _valid_slab(cls, v):
        if v is None:
            return v
        if float(v) not in GST_SLABS:
            raise ValueError(
                f"gst_rate must be one of the standard GST slabs: "
                f"{', '.join(str(s) for s in GST_SLABS)}"
            )
        return float(v)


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
