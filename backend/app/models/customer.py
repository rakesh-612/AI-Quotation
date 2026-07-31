# ============================================================
# customer.py
# ORM model representing the 'customers' table in the database.
# Each row stores customer/company information used for
# quotation creation and management.
# ============================================================

# --- Third-party imports ---
from sqlalchemy import Column, Integer, String, DateTime, ForeignKey

# --- Standard library imports ---
from datetime import datetime, timezone

# --- Internal module imports ---
from app.database.base import Base


class Customer(Base):
    """
    ORM model for the 'customers' database table.

    Stores customer details that can later be linked
    to quotations and invoices.

    Columns:
        id             (int)      — Auto-incrementing primary key.
        company_name   (str)      — Customer company name.
        contact_person (str)      — Primary contact person.
        email          (str)      — Customer email address.
        phone          (str)      — Customer phone number.
        gstin          (str)      — Customer GSTIN (GST registration number).
        state          (str)      — Customer's state (for GST purposes).
        address        (str)      — Customer address.
        created_by     (int)      — User who created the customer.
        created_at     (datetime) — UTC timestamp of creation.
    """

    # Maps this Python class to the 'customers' table
    __tablename__ = "customers"

    # Primary key — unique customer identifier
    id = Column(Integer, primary_key=True, index=True)

    # Customer company name
    company_name = Column(String, nullable=False)

    # Main contact person
    contact_person = Column(String, nullable=False)

    # Customer email address
    email = Column(String)

    # Customer phone number
    phone = Column(String)

    # Customer GSTIN (GST registration number)
    gstin = Column(String)

    # Customer's state (used alongside GSTIN for GST purposes)
    state = Column(String)

    # Customer address
    address = Column(String)

    # Reference to the user who created this customer.
    # FIX (performance): index=True - every query in this app filters on
    # created_by for tenant scoping, so without an index each one is a
    # sequential scan over the whole table.
    created_by = Column(Integer, ForeignKey("users.id"), index=True)

    # UTC timestamp when the customer record was created
    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc)
    )