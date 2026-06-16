# ============================================================
# product_router.py
# Handles Product CRUD operations.
# ============================================================

# --- Third-party imports ---
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import or_

# --- Internal module imports ---
from app.database.database import get_db
from app.models.product import Product
from app.schemas.product_schema import (ProductCreate, ProductUpdate, ProductResponse)

from app.services.auth_service import get_current_user
from app.models.user import User

# Initialize router
router = APIRouter(prefix="/products", tags=["Products"])


# ============================================================
# ROUTE: POST /
# PURPOSE: Create a new product
# ============================================================
@router.post("/", response_model=ProductResponse)
def create_product(data: ProductCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):

    product = Product(
        name=data.name,
        description=data.description,
        category=data.category,
        unit=data.unit,
        unit_price=data.unit_price,
        created_by=current_user.id
    )

    db.add(product)
    db.commit()
    db.refresh(product)

    return product


# ============================================================
# ROUTE: GET /
# PURPOSE: Get all products with filters
# ============================================================
@router.get("/", response_model=list[ProductResponse])
def get_products(

    search: str | None = None,

    page: int = 1,

    limit: int = 10,

    sort_by: str = "id",

    sort_order: str = "desc",

    db: Session = Depends(get_db),

    current_user: User = Depends(get_current_user),

):

    # query = db.query(Product)

    query = db.query(Product).filter(Product.created_by == current_user.id)

    if search:

        query = query.filter(
            or_(
                Product.name.ilike(f"%{search}%"),
                Product.category.ilike(f"%{search}%"),
                Product.description.ilike(f"%{search}%")
            )
        )

    allowed_sort_fields = [
        "id",
        "name",
        "category",
        "unit_price"
    ]

    if sort_by not in allowed_sort_fields:
        sort_by = "id"

    column = getattr(Product, sort_by)

    if sort_order == "asc":
        query = query.order_by(column.asc())
    else:
        query = query.order_by(column.desc())

    offset = (page - 1) * limit

    return query.offset(offset).limit(limit).all()


# ============================================================
# ROUTE: GET /{product_id}
# PURPOSE: Get product by id
# ============================================================
@router.get("/{product_id}", response_model=ProductResponse)
def get_product(product_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):

    # product = db.query(Product).filter(Product.id == product_id).first()

    product = db.query(Product).filter(
        Product.id == product_id,
        Product.created_by == current_user.id
    ).first()

    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    return product


# ============================================================
# ROUTE: PUT /{product_id}
# PURPOSE: Update product
# ============================================================
@router.put("/{product_id}", response_model=ProductResponse)
def update_product(
    product_id: int,
    data: ProductUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):

    # product = db.query(Product).filter(Product.id == product_id).first()

    product = db.query(Product).filter(
        Product.id == product_id,
        Product.created_by == current_user.id
    ).first()

    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    update_data = data.model_dump(exclude_unset=True)

    for key, value in update_data.items():
        setattr(product, key, value)

    db.commit()
    db.refresh(product)

    return product


# ============================================================
# ROUTE: DELETE /{product_id}
# PURPOSE: Delete product
# ============================================================
@router.delete("/{product_id}")
def delete_product(
    product_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):

    # product = db.query(Product).filter(Product.id == product_id).first()

    product = db.query(Product).filter(
        Product.id == product_id,
        Product.created_by == current_user.id
    ).first()

    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    db.delete(product)
    db.commit()

    return {"message": "Product deleted successfully"}
