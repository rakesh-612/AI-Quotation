# ============================================================
# ai_quotation_router.py
# Handles AI quotation generation.
# ============================================================

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database.database import get_db
from app.models.product import Product
from app.schemas.ai_quotation_schema import (
    AIQuotationRequest, AIQuotationResponse)
from app.services.quotation_ai_service import (
    extract_products, AIQuotationUnavailable)
from app.services.auth_service import get_current_user
from app.models.user import User

router = APIRouter(prefix="/ai-quotation", tags=["AI Quotation"])


@router.post("/generate", response_model=AIQuotationResponse)
def generate_ai_quotation(
    data: AIQuotationRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    # FIX: extract_products() previously had no error boundary here, so a
    # missing/invalid GROQ_API_KEY or any Groq-side failure surfaced as a
    # raw, unhelpful 500. Now it's caught and returned as a 503 with the
    # actual reason, which the frontend displays directly instead of a
    # generic/misleading message.
    try:
        extracted_products = extract_products(data.requirement)
    except AIQuotationUnavailable as e:
        raise HTTPException(status_code=503, detail=str(e))

    quotation_items = []
    unmatched_products = []
    subtotal = 0

    # Load once — used for the reverse-match fallback below.
    user_products = db.query(Product).filter(
        Product.created_by == current_user.id).all()

    for item in extracted_products:

        name = item["product_name"].strip().lower()

        # FIX: was an exact match (ilike without wildcards), which almost
        # never matched real catalog names. Then changed to a partial
        # match (catalog name contains the AI phrase). That still misses
        # the common case where the AI phrase is a pluralized/looser
        # version of a shorter catalog name (e.g. AI says "steel racks",
        # catalog has "Steel Rack") — catalog name doesn't contain the AI
        # phrase, but the AI phrase contains the catalog name. Now tries
        # both directions before giving up.
        product = db.query(Product).filter(
            Product.name.ilike(f"%{item['product_name']}%"),
            Product.created_by == current_user.id
        ).first()

        if not product:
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

        quotation_items.append(
            {
                "product_id": product.id,
                "product_name": product.name,
                "quantity": quantity,
                "unit_price": product.unit_price,
                "line_total": line_total
            }
        )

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
        "unmatched_products": unmatched_products
    }
