# ============================================================
# customer.py
# Handles Customer CRUD operations.
# ============================================================

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_

from app.database.database import get_db
from app.schemas.customer_schema import (
    CustomerCreate,
    CustomerResponse,
    CustomerUpdate,
    CustomerLookupResponse,
)
from app.models.customer import Customer
from app.models.quotation import Quotation
from app.services.auth_service import get_current_user
from app.models.user import User

router = APIRouter(prefix="/customers", tags=["Customers"])


@router.post("/", response_model=CustomerResponse)
def create_customer(
    data: CustomerCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Build from the validated payload so newly-added optional fields can
    # never be silently forgotten here again (cf. H-3 on products).
    customer = Customer(**data.model_dump(), created_by=current_user.id)
    db.add(customer)
    db.commit()
    db.refresh(customer)
    return customer


@router.get("/", response_model=list[CustomerResponse])
def get_customers(
    search: str | None = None,
    # FIX (M-4, M-5): bounded page/limit -> page=0 and limit=huge are 422s.
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=100),
    sort_by: str = "id",
    sort_order: str = "desc",
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Customer).filter(Customer.created_by == current_user.id)

    if search:
        query = query.filter(
            or_(
                Customer.company_name.ilike(f"%{search}%"),
                Customer.contact_person.ilike(f"%{search}%"),
                Customer.email.ilike(f"%{search}%"),
            )
        )

    allowed_sort_fields = ["id", "company_name", "contact_person", "email"]
    if sort_by not in allowed_sort_fields:
        sort_by = "id"
    column = getattr(Customer, sort_by)
    query = query.order_by(column.asc() if sort_order.lower() == "asc" else column.desc())

    offset = (page - 1) * limit
    return query.offset(offset).limit(limit).all()


@router.get("/lookup", response_model=list[CustomerLookupResponse])
def customer_lookup(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Slim id + company_name list for populating pickers.

    FIX (M-5): replaces the four screens that fetched the entire customer
    catalogue with `limit: 1000` just to resolve names. This returns two
    columns for the whole tenant with no per-row payload bloat.
    """
    return (
        db.query(Customer.id, Customer.company_name)
        .filter(Customer.created_by == current_user.id)
        .order_by(Customer.company_name.asc())
        .all()
    )


@router.get("/{customer_id}", response_model=CustomerResponse)
def get_customer(
    customer_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    customer = db.query(Customer).filter(
        Customer.id == customer_id,
        Customer.created_by == current_user.id,
    ).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    return customer


@router.put("/{customer_id}", response_model=CustomerResponse)
def update_customer(
    customer_id: int,
    data: CustomerUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    customer = db.query(Customer).filter(
        Customer.id == customer_id,
        Customer.created_by == current_user.id,
    ).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(customer, key, value)

    db.commit()
    db.refresh(customer)
    return customer


@router.delete("/{customer_id}")
def delete_customer(
    customer_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    FIX (H-7): a customer with dependent quotations used to raise an
    unhandled ForeignKeyViolation -> 500 with a useless "Failed to delete"
    toast. We now check for dependents and return an actionable 409 the UI
    can display verbatim.
    """
    customer = db.query(Customer).filter(
        Customer.id == customer_id,
        Customer.created_by == current_user.id,
    ).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    linked = db.query(Quotation).filter(Quotation.customer_id == customer_id).count()
    if linked:
        raise HTTPException(
            status_code=409,
            detail=(
                f"This customer has {linked} quotation(s). Delete those first, "
                f"or archive the customer instead."
            ),
        )

    db.delete(customer)
    db.commit()
    return {"message": "Customer deleted successfully"}
