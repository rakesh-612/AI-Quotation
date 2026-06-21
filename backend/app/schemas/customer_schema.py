# ============================================================
# customer_schema.py
# Pydantic schemas for Customer API requests and responses.
# Used for request validation and response serialization.
# ============================================================

# --- Third-party imports ---
from pydantic import BaseModel, EmailStr


class CustomerCreate(BaseModel):
    """
    Request schema for creating a customer.

    Fields:
        company_name   (str)      — Customer company name.
        contact_person (str)      — Primary contact person.
        email          (EmailStr) — Customer email address.
        phone          (str)      — Customer phone number.
        gstin          (str)      — Customer GSTIN (GST registration number).
        state          (str)      — Customer's state (for GST purposes).
        address        (str)      — Customer address.
    """

    company_name: str
    contact_person: str
    email: EmailStr | None = None
    phone: str | None = None
    gstin: str | None = None
    state: str | None = None
    address: str | None = None


class CustomerUpdate(BaseModel):
    """
    Request schema for updating a customer.

    All fields are optional.
    """

    company_name: str | None = None
    contact_person: str | None = None
    email: EmailStr | None = None
    phone: str | None = None
    gstin: str | None = None
    state: str | None = None
    address: str | None = None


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