# ============================================================
# ai_quotation_router.py
# Handles AI quotation generation.
# ============================================================

# --- Third-party imports ---
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

# --- Internal module imports ---
from app.database.database import get_db

from app.models.product import Product

from app.schemas.ai_quotation_schema import (AIQuotationRequest, AIQuotationResponse)

from app.services.quotation_ai_service import (extract_products)

from app.services.auth_service import get_current_user
from app.models.user import User

# Initialize router
router = APIRouter(prefix="/ai-quotation", tags=["AI Quotation"])


# ============================================================
# ROUTE: POST /generate
# PURPOSE: Generate quotation using AI
# ============================================================
@router.post("/generate", response_model=AIQuotationResponse)
def generate_ai_quotation(
    data: AIQuotationRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    extracted_products = extract_products(data.requirement)

    quotation_items = []

    subtotal = 0

    for item in extracted_products:

        # product = db.query(Product).filter(Product.name.ilike(item["product_name"])).first()

        product = db.query(Product).filter(
            Product.name.ilike(item["product_name"]),
            Product.created_by == current_user.id
        ).first()

        if not product:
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
        "grand_total": grand_total
    }
