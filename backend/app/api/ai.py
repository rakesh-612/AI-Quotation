# ============================================================
# ai.py
# AI chat endpoint, grounded (optionally) in the user's real business data.
# ============================================================

import logging

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.database.database import get_db
from app.schemas.ai_schema import AIRequest, AIResponse
from app.services.ai_service import ask_ai
from app.services.auth_service import get_current_user
from app.models.user import User
from app.models.customer import Customer
from app.models.product import Product
from app.models.quotation import Quotation
from app.models.company_settings_model import CompanySettings
from app.core.rate_limit import limiter

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/ai", tags=["AI"])

RECENT_QUOTATIONS_LIMIT = 20


def _build_business_context(db: Session, user_id: int) -> str:
    """Assemble a compact plain-text snapshot of the user's business data."""

    total_customers = db.query(Customer).filter(Customer.created_by == user_id).count()
    total_products = db.query(Product).filter(Product.created_by == user_id).count()
    total_quotations = db.query(Quotation).filter(Quotation.created_by == user_id).count()

    total_revenue = db.query(
        func.coalesce(func.sum(Quotation.grand_total), 0)
    ).filter(Quotation.created_by == user_id).scalar() or 0

    status_rows = (
        db.query(Quotation.status, func.count(Quotation.id))
        .filter(Quotation.created_by == user_id)
        .group_by(Quotation.status)
        .all()
    )
    status_counts = {status: count for status, count in status_rows} if status_rows else {}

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
            f"| status: {q.status} | total: Rs {(q.grand_total or 0):.2f} | created: {created}"
        )

    lines = [
        f"Total customers: {total_customers}",
        f"Total products: {total_products}",
        f"Total quotations (all-time): {total_quotations}",
        f"Total revenue across ALL quotations, all-time: Rs {total_revenue:.2f}",
        f"Quotation status breakdown: {status_counts or 'no quotations yet'}",
        "",
        f"Most recent quotations (up to {RECENT_QUOTATIONS_LIMIT}, newest first - "
        f"NOT the full history if total quotations exceeds this number):",
    ]
    lines += recent_lines if recent_lines else ["  (no quotations yet)"]
    return "\n".join(lines)


@router.post("/generate", response_model=AIResponse)
@limiter.limit("20/minute")
def generate(
    request: Request,
    data: AIRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    FIX (M-13): rate-limited (an authenticated user could otherwise drain the
    Groq budget), history is capped and passed structured (M-8), and the
    business snapshot is now OPT-IN per user - if they've switched
    ai_grounding_enabled off in Settings, their real customer names and
    revenue never leave the box.
    """

    # Respect the per-user grounding preference.
    settings = db.query(CompanySettings).filter(
        CompanySettings.created_by == current_user.id
    ).first()
    grounding_enabled = settings.ai_grounding_enabled if settings else True

    business_context = None
    if grounding_enabled:
        try:
            business_context = _build_business_context(db, current_user.id)
        except Exception as e:
            logger.error("AI context error: %s", e)
            business_context = None

    history = [{"role": m.role, "content": m.content} for m in data.history]
    result = ask_ai(data.prompt, business_context, history=history)

    return {"response": result}
