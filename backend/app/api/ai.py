# ============================================================
# ai_router.py
# Handles AI endpoints.
# ============================================================

# --- Third-party imports ---
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func

# --- Internal imports ---
from app.database.database import get_db
from app.schemas.ai_schema import AIRequest, AIResponse
from app.services.ai_service import ask_ai
from app.services.auth_service import get_current_user
from app.models.user import User
from app.models.customer import Customer
from app.models.product import Product
from app.models.quotation import Quotation

# Initialize router
router = APIRouter(prefix="/ai", tags=["AI"])

# How many recent quotations to include in the snapshot. Kept small to
# control prompt size/cost — most "what's going on" questions are
# answerable from a recent window; explicitly told to the model so it
# doesn't pretend the window covers everything (see ai_service.py).
RECENT_QUOTATIONS_LIMIT = 20


def _build_business_context(db: Session, user_id: int) -> str:
    """
    NEW (Point 10, enhancement 4/4) — assembles a compact, plain-text
    snapshot of the current user's real business data: totals, status
    breakdown, and recent quotations with customer names. This is what
    actually fixes the hallucination problem from Point 6 — previously
    the AI chat had a disclaimer telling it to admit it had no data;
    now it has real (if recency-limited) data to answer from.
    """

    total_customers = db.query(Customer).filter(Customer.created_by == user_id).count()
    total_products = db.query(Product).filter(Product.created_by == user_id).count()
    total_quotations = db.query(Quotation).filter(Quotation.created_by == user_id).count()

    total_revenue = db.query(
        func.coalesce(func.sum(Quotation.grand_total), 0)
    ).filter(Quotation.created_by == user_id).scalar() or 0

    status_rows = db.query(
        Quotation.status, func.count(Quotation.id)
    ).filter(Quotation.created_by == user_id).group_by(Quotation.status).all()
    status_counts = {status: count for status, count in status_rows} if status_rows else {}

    # Join to customer for a readable company name instead of a bare ID.
    recent = (
        db.query(Quotation, Customer.company_name)
        .outerjoin(Customer, Quotation.customer_id == Customer.id)
        .filter(Quotation.created_by == user_id)
        .order_by(Quotation.created_at.desc())
        .limit(RECENT_QUOTATIONS_LIMIT)
        .all()
    )

    recent_lines = []
    for q, company_name in recent:
        created = q.created_at.strftime("%d %b %Y") if q.created_at else "unknown date"
        recent_lines.append(
            f"- {q.quotation_number} | customer: {company_name or f'#{q.customer_id}'} "
            f"| status: {q.status} | total: ₹{(q.grand_total or 0):.2f} | created: {created}"
        )

    lines = [
        f"Total customers: {total_customers}",
        f"Total products: {total_products}",
        f"Total quotations (all-time): {total_quotations}",
        f"Total revenue across ALL quotations, all-time: ₹{total_revenue:.2f}",
        f"Quotation status breakdown: {status_counts or 'no quotations yet'}",
        "",
        f"Most recent quotations (up to {RECENT_QUOTATIONS_LIMIT}, newest first — "
        f"this is NOT the full history if total quotations exceeds this number):",
    ]
    lines += recent_lines if recent_lines else ["  (no quotations yet)"]

    return "\n".join(lines)


# ============================================================
# ROUTE: POST /generate
# PURPOSE: Generate AI response, grounded in the user's real business data
# ============================================================
@router.post("/generate", response_model=AIResponse)
def generate(
    data: AIRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    # Build the grounding snapshot defensively - a single malformed/legacy
    # row (e.g. a NULL grand_total) must never turn a chat request into a
    # raw 500. If context assembly fails, answer without it instead.
    try:
        business_context = _build_business_context(db, current_user.id)
    except Exception as e:
        print(f"[AI context error] {e}")
        business_context = None

    # ask_ai already catches Groq errors and returns a friendly string,
    # so this endpoint returns 200 with a usable message even when the
    # model provider is down, rate-limited, or misconfigured.
    result = ask_ai(data.prompt, business_context)

    return {
        "response": result
    }