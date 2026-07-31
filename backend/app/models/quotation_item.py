# ============================================================
# quotation_item.py
# Stores products inside quotations.
# ============================================================

from sqlalchemy import Column, Integer, String, Float, ForeignKey

from app.database.base import Base


class QuotationItem(Base):
    """
    Stores line items belonging to a quotation.

    A quotation is a financial record: once issued, what it says must not
    change because someone later renamed or repriced a product. Every field
    the document needs to render is therefore snapshotted onto the line item
    at creation time (name, HSN code, GST rate, unit price) rather than being
    resolved through a join at read time.

    FIX (M-1): the PDF used to print "Product ID: 12" because no name was
    stored here, and QuotationDetailView fell back to "Product #12" whenever
    the product had since been deleted.
    """

    __tablename__ = "quotation_items"

    # Primary key
    id = Column(Integer, primary_key=True, index=True)

    # Parent quotation.
    # FIX (performance): index=True - the detail view and the delete path
    # both filter on this, and without an index each was a seq scan.
    quotation_id = Column(Integer, ForeignKey("quotations.id"), nullable=False, index=True)

    # Product reference. Kept for traceability, but display no longer
    # depends on the product row still existing.
    product_id = Column(Integer, ForeignKey("products.id"), index=True)

    # Snapshot of the product's name at the time the quotation was created.
    product_name = Column(String)

    # Snapshot of the HSN/SAC code and GST rate, so a reprinted PDF matches
    # what the customer originally received even if the catalog changed.
    hsn_code = Column(String)
    gst_rate = Column(Float)

    # Quantity
    quantity = Column(Integer, nullable=False)

    # Unit price snapshot
    unit_price = Column(Float, nullable=False)

    # Line total
    line_total = Column(Float, nullable=False)
