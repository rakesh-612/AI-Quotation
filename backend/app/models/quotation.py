# ============================================================
# quotation.py
# ORM model representing quotations.
# ============================================================

from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey
from datetime import datetime, timezone

from app.database.base import Base


class Quotation(Base):
    """
    Stores quotation header information.
    """

    __tablename__ = "quotations"

    # Primary key
    id = Column(Integer, primary_key=True, index=True)

    # Quotation number
    quotation_number = Column(String, unique=True, nullable=False)

    # Customer reference
    customer_id = Column(Integer, ForeignKey("customers.id"))

    # Financial fields
    subtotal = Column(Float, default=0)

    tax = Column(Float, default=0)

    discount = Column(Float, default=0)

    grand_total = Column(Float, default=0)

    # Status
    status = Column(String, default="draft")

    # NEW (Point 10 enhancement) — the frontend's QuotationsList.js already
    # had a "Valid Until" column wired up to display this, but it never
    # existed on the backend model, so it was permanently blank. Nullable
    # so existing rows don't break; the create route defaults it to 15
    # days from creation unless the user picks a different date.
    valid_until = Column(DateTime(timezone=True), nullable=True)

    # User who created quotation
    created_by = Column(Integer, ForeignKey("users.id"))

    # Created timestamp
    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc)
    )