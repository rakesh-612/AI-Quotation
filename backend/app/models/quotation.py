# ============================================================
# quotation.py
# ORM model representing quotations.
# ============================================================

from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, UniqueConstraint, Index
from datetime import datetime, timezone

from app.database.base import Base


class Quotation(Base):
    """
    Stores quotation header information.
    """

    __tablename__ = "quotations"

    # Primary key
    id = Column(Integer, primary_key=True, index=True)

    # Human-facing quotation number.
    #
    # FIX (C-1): this column used to be globally `unique=True` while the
    # number itself was generated from a PER-USER count
    # (f"QTN-{count + 1:05d}"). User A's first quotation and user B's first
    # quotation both computed to QTN-00001, so the second tenant to ever
    # create a quotation hit an unhandled IntegrityError -> 500. The same
    # count-based scheme also collided for a single user after any delete,
    # and raced between two concurrent creates.
    #
    # Numbers are now derived from the DB-assigned primary key and namespaced
    # by user - QTN-{user_id:04d}-{quotation_id:05d} - which is monotonic,
    # delete-safe, and concurrency-safe by construction. The uniqueness
    # constraint is scoped per user as well, so nothing about one tenant's
    # data can ever block another tenant's write.
    quotation_number = Column(String, nullable=False)

    # Customer reference. index=True because the customer -> quotations
    # lookup happens on every detail view, delete guard, and search join.
    customer_id = Column(Integer, ForeignKey("customers.id"), index=True)

    # Financial fields
    subtotal = Column(Float, default=0)

    tax = Column(Float, default=0)

    discount = Column(Float, default=0)

    grand_total = Column(Float, default=0)

    # Status. Valid values are constrained by the QuotationStatus enum in
    # quotation_schema.py - see H-8; this used to accept any arbitrary
    # string, which silently broke the dashboard's status counts.
    status = Column(String, default="draft")

    # Optional validity window. Nullable so existing rows don't break; the
    # create route defaults it to 15 days from creation unless the user
    # picks a different date.
    valid_until = Column(DateTime(timezone=True), nullable=True)

    # User who created quotation.
    # FIX (performance): index=True - every single query in this app filters
    # on created_by for tenant scoping, so without an index every one of
    # them is a sequential scan.
    created_by = Column(Integer, ForeignKey("users.id"), index=True)

    # Created timestamp. Indexed because recent-quotations and the revenue
    # trend both order/filter on it.
    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        index=True,
    )

    __table_args__ = (
        UniqueConstraint("created_by", "quotation_number", name="uq_quotation_number_per_user"),
        Index("ix_quotations_created_by_created_at", "created_by", "created_at"),
    )
