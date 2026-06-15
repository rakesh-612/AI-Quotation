# ============================================================
# quotation_item.py
# Stores products inside quotations.
# ============================================================

from sqlalchemy import Column, Integer, Float, ForeignKey

from app.database.base import Base


class QuotationItem(Base):
    """
    Stores line items belonging to a quotation.
    """

    __tablename__ = "quotation_items"

    # Primary key
    id = Column(Integer, primary_key=True, index=True)

    # Parent quotation
    quotation_id = Column(Integer, ForeignKey("quotations.id"))

    # Product reference
    product_id = Column(Integer, ForeignKey("products.id"))

    # Quantity
    quantity = Column(Integer, nullable=False)

    # Unit price snapshot
    unit_price = Column(Float, nullable=False)

    # Line total
    line_total = Column(Float, nullable=False)
