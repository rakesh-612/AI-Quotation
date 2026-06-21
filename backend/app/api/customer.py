# ============================================================
# customer_router.py
# Handles Customer CRUD operations.
# ============================================================

# --- Third-party imports ---
# FastAPI routing and dependency injection
from fastapi import APIRouter, Depends, HTTPException

# SQLAlchemy session type for DB operations
from sqlalchemy.orm import Session

from sqlalchemy import or_

# --- Internal module imports ---
# DB session factory (used as dependency)
from app.database.database import get_db

# Pydantic request schemas
from app.schemas.customer_schema import CustomerCreate, CustomerResponse, CustomerUpdate
from app.models.customer import Customer

from app.services.auth_service import get_current_user
from app.models.user import User

# Initialize the API router; this will be mounted in the main app (e.g., app.include_router)
router = APIRouter(prefix="/customers", tags=["Customers"])

# ============================================================
# ROUTE: POST /
# PURPOSE: Create a new customer
# ============================================================
@router.post("/", response_model=CustomerResponse)
def create_customer(data: CustomerCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    customer = Customer(
        company_name=data.company_name,
        contact_person=data.contact_person,
        email=data.email,
        phone=data.phone,
        gstin=data.gstin,
        state=data.state,
        address=data.address,
        created_by=current_user.id
    )

    db.add(customer)

    db.commit()

    db.refresh(customer)

    return customer


# ============================================================
# ROUTE: GET /
# PURPOSE: Get all customers
# ============================================================
# @router.get("/", response_model=list[CustomerResponse])
# def get_customers(db: Session = Depends(get_db)):

#     return db.query(Customer).all()


# ============================================================
# ROUTE: GET /
# PURPOSE: Get customers with search, sorting and pagination
# ============================================================
@router.get("/", response_model=list[CustomerResponse])
def get_customers(

    # Search keyword
    search: str | None = None,

    # Pagination
    page: int = 1,
    limit: int = 10,

    # Sorting
    sort_by: str = "id",
    sort_order: str = "desc",

    # Database session
    db: Session = Depends(get_db),

    current_user: User = Depends(get_current_user)

):
    """
    Get customers with:

        - Search
        - Pagination
        - Sorting
    """

    # Start building query
    # query = db.query(Customer)

    query = db.query(Customer).filter(Customer.created_by == current_user.id)

    # ========================================================
    # Search Filter
    # ========================================================
    if search:

        query = query.filter(
            or_(
                Customer.company_name.ilike(f"%{search}%"),
                Customer.contact_person.ilike(f"%{search}%"),
                Customer.email.ilike(f"%{search}%")
            )
        )

    # ========================================================
    # Sorting
    # ========================================================

    allowed_sort_fields = [
        "id",
        "company_name",
        "contact_person",
        "email"
    ]

    if sort_by not in allowed_sort_fields:
        sort_by = "id"

    column = getattr(Customer, sort_by)

    if sort_order.lower() == "asc":
        query = query.order_by(column.asc())
    else:
        query = query.order_by(column.desc())

    # ========================================================
    # Pagination
    # ========================================================

    offset = (page - 1) * limit

    query = query.offset(offset).limit(limit)

    # Execute query
    customers = query.all()

    return customers


# ============================================================
# ROUTE: GET /{customer_id}
# PURPOSE: Get customer by ID
# ============================================================
# @router.get("/{customer_id}", response_model=CustomerResponse)
# def get_customer(customer_id: int, db: Session = Depends(get_db)):

#     return db.query(Customer).filter(Customer.id == customer_id).first()


@router.get("/{customer_id}", response_model=CustomerResponse)
def get_customer(
    customer_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    customer = db.query(Customer).filter(Customer.id == customer_id, Customer.created_by == current_user.id).first()

    if not customer:
        raise HTTPException(
            status_code=404,
            detail="Customer not found"
        )

    return customer


# ============================================================
# ROUTE: PUT /{customer_id}
# PURPOSE: Update customer by ID
# ============================================================
# @router.put("/{customer_id}", response_model=CustomerResponse)
# def update_customer(customer_id: int, data: CustomerUpdate, db: Session = Depends(get_db)):

#     customer = db.query(Customer).filter(Customer.id == customer_id).first()

#     if not customer:
#         raise HTTPException(
#             status_code=404,
#             detail="Customer not found"
#         )

#     update_data = data.model_dump(exclude_unset=True)

#     for key, value in update_data.items():
#         setattr(customer, key, value)

#     db.commit()

#     db.refresh(customer)

#     return customer


@router.put("/{customer_id}", response_model=CustomerResponse)
def update_customer(
    customer_id: int,
    data: CustomerUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    customer = db.query(Customer).filter(Customer.id == customer_id, Customer.created_by == current_user.id).first()

    if not customer:
        raise HTTPException(
            status_code=404,
            detail="Customer not found"
        )

    update_data = data.model_dump(exclude_unset=True)

    for key, value in update_data.items():
        setattr(customer, key, value)

    db.commit()
    db.refresh(customer)

    return customer


# ============================================================
# ROUTE: DELETE /{customer_id}
# PURPOSE: Delete customer by ID
# ============================================================
# @router.delete("/{customer_id}")
# def delete_customer(customer_id: int, db: Session = Depends(get_db)):

#     customer = db.query(Customer).filter(Customer.id == customer_id).first()

#     if not customer:
#         raise HTTPException(
#             status_code=404,
#             detail="Customer not found"
#         )

#     db.delete(customer)

#     db.commit()

#     return {
#         "message": "Customer deleted successfully"
#     }


@router.delete("/{customer_id}")
def delete_customer(
    customer_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    customer = db.query(Customer).filter(
        Customer.id == customer_id,
        Customer.created_by == current_user.id
    ).first()

    if not customer:
        raise HTTPException(
            status_code=404,
            detail="Customer not found"
        )

    db.delete(customer)

    db.commit()

    return {
        "message": "Customer deleted successfully"
    }