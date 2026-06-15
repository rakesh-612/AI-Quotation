# ============================================================
# product.py
# ORM model representing the 'products' table in the database.
# Each row stores a product/service used in quotations.
# ============================================================

# --- Third-party imports ---
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey

# --- Standard library imports ---
from datetime import datetime, timezone

# --- Internal module imports ---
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
        created_by  (int)      — User who created the product.
        created_at  (datetime) — Creation timestamp.
    """

    __tablename__ = "products"

    # Primary key
    id = Column(Integer, primary_key=True, index=True)

    # Product name
    name = Column(String, nullable=False)

    # Product description
    description = Column(String)

    # Product category
    category = Column(String)

    # Unit of measurement
    unit = Column(String)

    # Price per unit
    unit_price = Column(Float, nullable=False)

    # User who created the product
    created_by = Column(Integer, ForeignKey("users.id"))

    # Record creation timestamp
    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc)
    )