# ============================================================
# ai_quotation.py
# Handles AI quotation generation (free-text -> matched line items).
# ============================================================

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from app.database.database import get_db
from app.models.product import Product
from app.schemas.ai_quotation_schema import AIQuotationRequest, AIQuotationResponse
from app.services.quotation_ai_service import extract_products, AIQuotationUnavailable
from app.services.auth_service import get_current_user
from app.models.user import User
from app.core.rate_limit import limiter

router = APIRouter(prefix="/ai-quotation", tags=["AI Quotation"])


@router.post("/generate", response_model=AIQuotationResponse)
@limiter.limit("20/minute")
def generate_ai_quotation(
    request: Request,
    data: AIQuotationRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Rate-limited (M-13): an authenticated user could otherwise loop this to
    # drain the Groq budget. A Groq-side failure is surfaced as a 503 with a
    # real reason instead of a raw 500.
    try:
        extracted_products = extract_products(data.requirement)
    except AIQuotationUnavailable as e:
        raise HTTPException(status_code=503, detail=str(e))

    quotation_items = []
    unmatched_products = []
    subtotal = 0

    user_products = db.query(Product).filter(Product.created_by == current_user.id).all()

    for item in extracted_products:
        name = item["product_name"].strip().lower()

        product = db.query(Product).filter(
            Product.name.ilike(f"%{item['product_name']}%"),
            Product.created_by == current_user.id,
        ).first()

        if not product:
            # Reverse/loose match: catalog name contained in the AI phrase.
            for p in user_products:
                p_name = (p.name or "").strip().lower()
                if p_name and (p_name in name or name in p_name):
                    product = p
                    break

        if not product:
            unmatched_products.append(item["product_name"])
            continue

        quantity = item["quantity"]
        line_total = quantity * product.unit_price
        subtotal += line_total

        quotation_items.append({
            "product_id": product.id,
            "product_name": product.name,
            "quantity": quantity,
            "unit_price": product.unit_price,
            "line_total": line_total,
        })

    discount = 0
    tax = 18
    tax_amount = ((subtotal - discount) * tax) / 100
    grand_total = subtotal + tax_amount

    return {
        "items": quotation_items,
        "subtotal": subtotal,
        "discount": discount,
        "tax": tax,
        "grand_total": grand_total,
        "unmatched_products": unmatched_products,
    }
