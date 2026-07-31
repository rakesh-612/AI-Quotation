# ============================================================
# dashboard.py
# Dashboard summary statistics and analytics data.
# ============================================================

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.database.database import get_db
from app.models.customer import Customer
from app.models.product import Product
from app.models.quotation import Quotation
from app.services.auth_service import get_current_user
from app.models.user import User

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])

_KNOWN_STATUSES = ("draft", "sent", "approved", "rejected")


@router.get("/summary")
def dashboard_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    total_customers = db.query(Customer).filter(
        Customer.created_by == current_user.id
    ).count()
    total_products = db.query(Product).filter(
        Product.created_by == current_user.id
    ).count()
    total_quotations = db.query(Quotation).filter(
        Quotation.created_by == current_user.id
    ).count()

    total_revenue = db.query(
        func.coalesce(func.sum(Quotation.grand_total), 0)
    ).filter(Quotation.created_by == current_user.id).scalar()

    return {
        "total_customers": total_customers,
        "total_products": total_products,
        "total_quotations": total_quotations,
        "total_revenue": total_revenue,
    }


@router.get("/recent-quotations")
def recent_quotations(
    # FIX (M-4/M-5): bounded so it can't be abused to dump the table.
    limit: int = Query(10, ge=1, le=50),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    quotations = (
        db.query(Quotation)
        .filter(Quotation.created_by == current_user.id)
        .order_by(Quotation.created_at.desc())
        .limit(limit)
        .all()
    )

    # Resolve customer names in a single batched query rather than N lookups.
    ids = {q.customer_id for q in quotations if q.customer_id is not None}
    name_map = {}
    if ids:
        name_map = {
            cid: name
            for cid, name in db.query(Customer.id, Customer.company_name)
            .filter(Customer.id.in_(ids))
            .all()
        }

    return [
        {
            "id": q.id,
            "quotation_number": q.quotation_number,
            "customer_id": q.customer_id,
            "customer_name": name_map.get(q.customer_id),
            "subtotal": q.subtotal,
            "tax": q.tax,
            "discount": q.discount,
            "grand_total": q.grand_total,
            "status": q.status,
        }
        for q in quotations
    ]


@router.get("/status-summary")
def status_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    FIX (performance): this used to fire four separate COUNT queries. A single
    GROUP BY does the same work in one round trip. Known statuses default to
    0 so the shape is stable even before any quotations exist.
    """
    rows = (
        db.query(Quotation.status, func.count(Quotation.id))
        .filter(Quotation.created_by == current_user.id)
        .group_by(Quotation.status)
        .all()
    )
    counts = {status: count for status, count in rows}
    return {status: counts.get(status, 0) for status in _KNOWN_STATUSES}


@router.get("/revenue")
def revenue(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    total_revenue = db.query(
        func.coalesce(func.sum(Quotation.grand_total), 0)
    ).filter(Quotation.created_by == current_user.id).scalar()
    return {"revenue": total_revenue}


@router.get("/revenue-trend")
def revenue_trend(
    months: int = Query(6, ge=1, le=24),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Monthly revenue for the last `months` months, oldest first, with empty
    months included as revenue 0.

    FIX (performance): selects only (created_at, grand_total) rather than
    materialising whole Quotation rows into Python just to sum them. Kept
    engine-agnostic (no date_trunc) so it works on SQLite and Postgres alike.
    """
    now = datetime.now(timezone.utc)
    start_year = now.year
    start_month = now.month - (months - 1)
    while start_month <= 0:
        start_month += 12
        start_year -= 1
    range_start = datetime(start_year, start_month, 1, tzinfo=timezone.utc)

    rows = (
        db.query(Quotation.created_at, Quotation.grand_total)
        .filter(
            Quotation.created_by == current_user.id,
            Quotation.created_at >= range_start,
        )
        .all()
    )

    buckets = []
    y, m = start_year, start_month
    for _ in range(months):
        buckets.append({"year": y, "month": m, "revenue": 0.0})
        m += 1
        if m > 12:
            m = 1
            y += 1
    lookup = {(b["year"], b["month"]): b for b in buckets}

    for created_at, grand_total in rows:
        if not created_at:
            continue
        key = (created_at.year, created_at.month)
        if key in lookup:
            lookup[key]["revenue"] += grand_total or 0

    month_names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
                   "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    return [
        {"month": f"{month_names[b['month'] - 1]} {b['year']}", "revenue": round(b["revenue"], 2)}
        for b in buckets
    ]
