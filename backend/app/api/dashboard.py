# ============================================================
# dashboard_router.py
# Handles Dashboard APIs.
# Provides summary statistics and analytics data.
# ============================================================

# --- Third-party imports ---
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func

# --- Internal module imports ---
from app.database.database import get_db

from app.models.customer import Customer
from app.models.product import Product
from app.models.quotation import Quotation

from app.services.auth_service import get_current_user
from app.models.user import User

# Initialize router
router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


# ============================================================
# ROUTE: GET /summary
# PURPOSE: Dashboard overview statistics
# ============================================================
@router.get("/summary")
def dashboard_summary(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """
    Returns overall dashboard statistics.

    Includes:
        - Total customers
        - Total products
        - Total quotations
        - Total revenue
    """

    total_customers = db.query(Customer).filter(
        Customer.created_by == current_user.id).count()

    total_products = db.query(Product).filter(
        Product.created_by == current_user.id).count()

    total_quotations = db.query(Quotation).filter(
        Quotation.created_by == current_user.id).count()

    # Calculate total revenue — scoped to current user only
    total_revenue = db.query(
        func.coalesce(
            func.sum(Quotation.grand_total),
            0
        )
    ).filter(
        Quotation.created_by == current_user.id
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
def recent_quotations(
    limit: int = 10,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Returns latest quotations.

    Query Params:
        limit (int) — Number of records to return.
    """

    quotations = db.query(Quotation).filter(
        Quotation.created_by == current_user.id
    ).order_by(Quotation.created_at.desc()).limit(limit).all()

    return quotations


# ============================================================
# ROUTE: GET /status-summary
# PURPOSE: Get quotation status counts
# ============================================================
@router.get("/status-summary")
def status_summary(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """
    Returns quotation counts grouped by status.
    """

    draft = db.query(Quotation).filter(
        Quotation.status == "draft", Quotation.created_by == current_user.id
    ).count()

    sent = db.query(Quotation).filter(
        Quotation.status == "sent", Quotation.created_by == current_user.id
    ).count()

    approved = db.query(Quotation).filter(
        Quotation.status == "approved", Quotation.created_by == current_user.id
    ).count()

    rejected = db.query(Quotation).filter(
        Quotation.status == "rejected", Quotation.created_by == current_user.id
    ).count()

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
def revenue(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """
    Returns total revenue from all quotations.
    """

    total_revenue = db.query(
        func.coalesce(
            func.sum(Quotation.grand_total),
            0
        )
    ).filter(
        Quotation.created_by == current_user.id
    ).scalar()

    return {
        "revenue": total_revenue
    }


# ============================================================
# ROUTE: GET /revenue-trend
# PURPOSE: NEW (Point 10 enhancement) — monthly revenue for the Dashboard
# trend chart. Aggregated in Python rather than via a DB-specific
# date-truncation function (e.g. Postgres's date_trunc), so this works
# the same regardless of which database engine is configured —
# SQLite, Postgres, etc. — without needing dialect-specific SQL.
# ============================================================
@router.get("/revenue-trend")
def revenue_trend(
    months: int = 6,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Returns total revenue grouped by month for the last `months` months
    (default 6), oldest first — shaped for a simple line/bar chart:

        [{"month": "Jan 2026", "revenue": 12500.0}, ...]

    Months with no quotations still appear, with revenue 0, so the chart
    doesn't show gaps.
    """

    months = max(1, min(months, 24))  # sane bounds — avoid absurd ranges

    now = datetime.now(timezone.utc)
    # First day of the month `months - 1` months ago, e.g. for months=6
    # and now=June, this lands on January 1st.
    start_year = now.year
    start_month = now.month - (months - 1)
    while start_month <= 0:
        start_month += 12
        start_year -= 1
    range_start = datetime(start_year, start_month, 1, tzinfo=timezone.utc)

    quotations = db.query(Quotation).filter(
        Quotation.created_by == current_user.id,
        Quotation.created_at >= range_start,
    ).all()

    # Build an ordered list of the last N month buckets first, so every
    # month appears even with zero revenue.
    buckets = []
    y, m = start_year, start_month
    for _ in range(months):
        buckets.append({"year": y, "month": m, "revenue": 0.0})
        m += 1
        if m > 12:
            m = 1
            y += 1

    bucket_lookup = {(b["year"], b["month"]): b for b in buckets}

    for q in quotations:
        if not q.created_at:
            continue
        key = (q.created_at.year, q.created_at.month)
        if key in bucket_lookup:
            bucket_lookup[key]["revenue"] += q.grand_total or 0

    month_names = [
        "Jan", "Feb", "Mar", "Apr", "May", "Jun",
        "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
    ]

    return [
        {
            "month": f"{month_names[b['month'] - 1]} {b['year']}",
            "revenue": round(b["revenue"], 2),
        }
        for b in buckets
    ]