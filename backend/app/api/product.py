# ============================================================
# product.py
# Handles Product CRUD operations.
# ============================================================

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_

from app.database.database import get_db
from app.models.product import Product
from app.models.quotation_item import QuotationItem
from app.schemas.product_schema import ProductCreate, ProductUpdate, ProductResponse
from app.services.auth_service import get_current_user
from app.models.user import User

router = APIRouter(prefix="/products", tags=["Products"])


@router.post("/", response_model=ProductResponse)
def create_product(
    data: ProductCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    FIX (H-3): hsn_code and gst_rate were accepted by the schema, existed on
    the model, and were sent by the frontend - but this route never assigned
    them, so they were silently dropped on create (yet worked on edit, which
    made the bug look intermittent). Building from the validated payload
    means a new field can never be forgotten here again.
    """
    payload = data.model_dump()
    # gst_rate defaults to 18 at the schema level; guard against an explicit null.
    if payload.get("gst_rate") is None:
        payload["gst_rate"] = 18.0

    product = Product(**payload, created_by=current_user.id)
    db.add(product)
    db.commit()
    db.refresh(product)
    return product


@router.get("/", response_model=list[ProductResponse])
def get_products(
    search: str | None = None,
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=100),
    sort_by: str = "id",
    sort_order: str = "desc",
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Product).filter(Product.created_by == current_user.id)

    if search:
        query = query.filter(
            or_(
                Product.name.ilike(f"%{search}%"),
                Product.category.ilike(f"%{search}%"),
                Product.description.ilike(f"%{search}%"),
            )
        )

    allowed_sort_fields = ["id", "name", "category", "unit_price"]
    if sort_by not in allowed_sort_fields:
        sort_by = "id"
    column = getattr(Product, sort_by)
    query = query.order_by(column.asc() if sort_order.lower() == "asc" else column.desc())

    offset = (page - 1) * limit
    return query.offset(offset).limit(limit).all()


@router.get("/{product_id}", response_model=ProductResponse)
def get_product(
    product_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    product = db.query(Product).filter(
        Product.id == product_id,
        Product.created_by == current_user.id,
    ).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return product


@router.put("/{product_id}", response_model=ProductResponse)
def update_product(
    product_id: int,
    data: ProductUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    product = db.query(Product).filter(
        Product.id == product_id,
        Product.created_by == current_user.id,
    ).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(product, key, value)

    db.commit()
    db.refresh(product)
    return product


@router.delete("/{product_id}")
def delete_product(
    product_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    FIX (H-7): a product referenced by any quotation line item used to raise
    an unhandled ForeignKeyViolation -> 500. We now return an actionable 409.
    (Line items keep their own name/price snapshot, so historic quotations
    still render correctly regardless.)
    """
    product = db.query(Product).filter(
        Product.id == product_id,
        Product.created_by == current_user.id,
    ).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    linked = db.query(QuotationItem).filter(QuotationItem.product_id == product_id).count()
    if linked:
        raise HTTPException(
            status_code=409,
            detail=(
                f"This product appears in {linked} quotation line item(s) and "
                f"cannot be deleted."
            ),
        )

    db.delete(product)
    db.commit()
    return {"message": "Product deleted successfully"}
