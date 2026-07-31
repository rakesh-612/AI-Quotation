# ============================================================
# product.py
# ORM model representing the 'products' table in the database.
# Each row stores a product/service used in quotations.
# ============================================================

from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey
from datetime import datetime, timezone

from app.database.base import Base


class Product(Base):
    """
    ORM model for the 'products' database table.

    Columns:
        id          (int)      — Primary key.
        name        (str)      — Product name.
        description (str)      — Product description.
        category    (str)      — Product category.
        unit        (str)      — Unit of measure.
        unit_price  (float)    — Price per unit.
        hsn_code    (str)      — HSN/SAC code for GST purposes.
        gst_rate    (float)    — GST rate percentage (e.g. 18.0).
        created_by  (int)      — User who created the product.
        created_at  (datetime) — Creation timestamp.
    """

    __tablename__ = "products"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    description = Column(String)
    category = Column(String)
    unit = Column(String)
    unit_price = Column(Float, nullable=False)

    # NEW: HSN/SAC code and GST rate — previously collected by the frontend
    # form but had no backing columns, so they were silently discarded.
    hsn_code = Column(String)
    gst_rate = Column(Float, default=18.0)

    # FIX (performance): index=True - tenant scoping filters on this in
    # every single query, so an unindexed column means a seq scan each time.
    created_by = Column(Integer, ForeignKey("users.id"), index=True)
    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc)
    )
