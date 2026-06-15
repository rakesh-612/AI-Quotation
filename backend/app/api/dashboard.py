# ============================================================
# dashboard_router.py
# Handles Dashboard APIs.
# Provides summary statistics and analytics data.
# ============================================================

# --- Third-party imports ---
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func

# --- Internal module imports ---
from app.database.database import get_db

from app.models.customer import Customer
from app.models.product import Product
from app.models.quotation import Quotation

# Initialize router
router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


# ============================================================
# ROUTE: GET /summary
# PURPOSE: Dashboard overview statistics
# ============================================================
@router.get("/summary")
def dashboard_summary(db: Session = Depends(get_db)):
    """
    Returns overall dashboard statistics.

    Includes:
        - Total customers
        - Total products
        - Total quotations
        - Total revenue
    """

    # Count total customers
    total_customers = db.query(Customer).count()

    # Count total products
    total_products = db.query(Product).count()

    # Count total quotations
    total_quotations = db.query(Quotation).count()

    # Calculate total revenue
    total_revenue = db.query(
        func.coalesce(
            func.sum(Quotation.grand_total),
            0
        )
    ).scalar()

    return {
        "total_customers": total_customers,
        "total_products": total_products,
        "total_quotations": total_quotations,
        "total_revenue": total_revenue
    }


# ============================================================
# ROUTE: GET /recent-quotations
# PURPOSE: Get latest quotations
# ============================================================
@router.get("/recent-quotations")
def recent_quotations(limit: int = 10, db: Session = Depends(get_db)):
    """
    Returns latest quotations.

    Query Params:
        limit (int) — Number of records to return.
    """

    quotations = db.query(Quotation).order_by(Quotation.created_at.desc()).limit(limit).all()

    return quotations


# ============================================================
# ROUTE: GET /status-summary
# PURPOSE: Get quotation status counts
# ============================================================
@router.get("/status-summary")
def status_summary(db: Session = Depends(get_db)):
    """
    Returns quotation counts grouped by status.
    """

    draft = db.query(Quotation).filter(Quotation.status == "draft").count()

    sent = db.query(Quotation).filter(Quotation.status == "sent").count()

    approved = db.query(Quotation).filter(Quotation.status == "approved").count()

    rejected = db.query(Quotation).filter(Quotation.status == "rejected").count()

    return {
        "draft": draft,
        "sent": sent,
        "approved": approved,
        "rejected": rejected
    }


# ============================================================
# ROUTE: GET /revenue
# PURPOSE: Get total revenue
# ============================================================
@router.get("/revenue")
def revenue(db: Session = Depends(get_db)):
    """
    Returns total revenue from all quotations.
    """

    total_revenue = db.query(
        func.coalesce(
            func.sum(Quotation.grand_total),
            0
        )
    ).scalar()

    return {
        "revenue": total_revenue
    }
