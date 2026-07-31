# ============================================================
# customer_schema.py
# Pydantic schemas for Customer API requests and responses.
# Used for request validation and response serialization.
# ============================================================

# --- Third-party imports ---
from pydantic import BaseModel, EmailStr, Field, field_validator


def _blank_to_none(value):
    """
    Normalise empty/whitespace-only strings to None.

    FIX (H-2): `email: EmailStr | None = None` correctly declares email as
    optional, but the frontend form's empty value is "" - not null - and
    EmailStr rejects the empty string with a 422. The UI labels Email as
    optional, so a user leaving it blank got "Failed to add customer." with
    no explanation, and the same builder is used for updates, so *editing*
    any customer without an email failed too.

    The saga now sends null (see CustomerSaga.js), but validating here as
    well means the API is correct for every caller, not just that one.
    """
    if isinstance(value, str) and not value.strip():
        return None
    return value


class CustomerCreate(BaseModel):
    """
    Request schema for creating a customer.

    Fields:
        company_name   (str)      - Customer company name.
        contact_person (str)      - Primary contact person.
        email          (EmailStr) - Customer email address.
        phone          (str)      - Customer phone number.
        gstin          (str)      - Customer GSTIN (GST registration number).
        state          (str)      - Customer's state (for GST purposes).
        address        (str)      - Customer address.
    """

    # min_length=1 after stripping: "   " is not a company name.
    company_name: str = Field(min_length=1, max_length=255)
    contact_person: str = Field(min_length=1, max_length=255)
    email: EmailStr | None = None
    phone: str | None = Field(default=None, max_length=32)
    gstin: str | None = Field(default=None, max_length=32)
    state: str | None = Field(default=None, max_length=64)
    address: str | None = Field(default=None, max_length=512)

    @field_validator("email", "phone", "gstin", "state", "address", mode="before")
    @classmethod
    def _empty_string_to_none(cls, v):
        return _blank_to_none(v)

    @field_validator("company_name", "contact_person", mode="before")
    @classmethod
    def _strip_required(cls, v):
        return v.strip() if isinstance(v, str) else v


class CustomerUpdate(BaseModel):
    """
    Request schema for updating a customer.

    All fields are optional.
    """

    company_name: str | None = Field(default=None, min_length=1, max_length=255)
    contact_person: str | None = Field(default=None, min_length=1, max_length=255)
    email: EmailStr | None = None
    phone: str | None = Field(default=None, max_length=32)
    gstin: str | None = Field(default=None, max_length=32)
    state: str | None = Field(default=None, max_length=64)
    address: str | None = Field(default=None, max_length=512)

    @field_validator("email", "phone", "gstin", "state", "address", mode="before")
    @classmethod
    def _empty_string_to_none(cls, v):
        return _blank_to_none(v)

    @field_validator("company_name", "contact_person", mode="before")
    @classmethod
    def _strip_required(cls, v):
        return v.strip() if isinstance(v, str) else v


class CustomerResponse(BaseModel):
    """
    Response schema returned by Customer APIs.
    """

    id: int
    company_name: str
    contact_person: str
    email: str | None = None
    phone: str | None = None
    gstin: str | None = None
    state: str | None = None
    address: str | None = None

    class Config:
        from_attributes = True


class CustomerLookupResponse(BaseModel):
    """
    Slim projection for name resolution.

    FIX (M-5): four separate screens were fetching the entire customer
    catalogue with `limit: 1000` purely to turn a customer_id into a company
    name for display. QuotationResponse now carries customer_name directly,
    which removes most of that need - and where a full picker list is still
    wanted (the New Quotation customer dropdown), this endpoint returns two
    columns instead of the whole row.
    """

    id: int
    company_name: str

    class Config:
        from_attributes = True
