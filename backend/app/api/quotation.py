# ============================================================
# quotation_router.py
# Handles Quotation CRUD operations.
# ============================================================

# --- Third-party imports ---
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import or_

# --- Internal module imports ---
from app.database.database import get_db

from app.models.quotation import Quotation
from app.models.quotation_item import QuotationItem
from app.models.customer import Customer
from app.models.product import Product

from app.schemas.quotation_schema import (QuotationCreate, QuotationUpdate, QuotationResponse)

from fastapi.responses import FileResponse

from app.services.pdf_service import generate_quotation_pdf

from app.services.auth_service import get_current_user
from app.models.user import User

from app.services.mail_service import send_quotation_email

# Initialize router
router = APIRouter(prefix="/quotations", tags=["Quotations"])


# ============================================================
# ROUTE: POST /
# PURPOSE: Create quotation
# ============================================================
@router.post("/", response_model=QuotationResponse)
def create_quotation(data: QuotationCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):

    # customer = db.query(Customer).filter(Customer.id == data.customer_id).first()

    customer = db.query(Customer).filter(
        Customer.id == data.customer_id,
        Customer.created_by == current_user.id
    ).first()

    if not customer:
        raise HTTPException(
            status_code=404,
            detail="Customer not found"
        )

    subtotal = 0

    quotation_count = db.query(Quotation).count()

    quotation_number = f"QTN-{quotation_count + 1:05d}"

    quotation = Quotation(
        quotation_number=quotation_number,
        customer_id=data.customer_id,
        discount=data.discount,
        tax=data.tax,
        status="draft",
        created_by=current_user.id
    )

    db.add(quotation)
    db.commit()
    db.refresh(quotation)

    for item in data.items:

        # product = db.query(Product).filter(Product.id == item.product_id).first()

        product = db.query(Product).filter(
            Product.id == item.product_id,
            Product.created_by == current_user.id
        ).first()

        if not product:
            raise HTTPException(
                status_code=404,
                detail=f"Product {item.product_id} not found"
            )

        line_total = product.unit_price * item.quantity

        subtotal += line_total

        quotation_item = QuotationItem(
            quotation_id=quotation.id,
            product_id=product.id,
            quantity=item.quantity,
            unit_price=product.unit_price,
            line_total=line_total
        )

        db.add(quotation_item)

    tax_amount = ((subtotal - data.discount) * data.tax) / 100

    grand_total = subtotal - data.discount + tax_amount

    quotation.subtotal = subtotal
    quotation.grand_total = grand_total

    db.commit()
    db.refresh(quotation)

    return quotation


# ============================================================
# ROUTE: GET /
# PURPOSE: Get all quotations
# ============================================================
@router.get("/", response_model=list[QuotationResponse])
def get_quotations(

    search: str | None = None,

    status: str | None = None,

    customer_id: int | None = None,

    page: int = 1,

    limit: int = 10,

    sort_by: str = "id",

    sort_order: str = "desc",

    db: Session = Depends(get_db),

    current_user: User = Depends(get_current_user),

):

    # query = db.query(Quotation)

    query = db.query(Quotation).filter(
        Quotation.created_by == current_user.id
    )

    if search:

        query = query.filter(Quotation.quotation_number.ilike(f"%{search}%"))

    if status:

        query = query.filter(Quotation.status == status)

    if customer_id:

        query = query.filter(Quotation.customer_id == customer_id)

    allowed_sort_fields = [
        "id",
        "quotation_number",
        "grand_total",
        "status"
    ]

    if sort_by not in allowed_sort_fields:
        sort_by = "id"

    column = getattr(Quotation, sort_by)

    if sort_order == "asc":
        query = query.order_by(column.asc())
    else:
        query = query.order_by(column.desc())

    offset = (page - 1) * limit

    return query.offset(offset).limit(limit).all()


# ============================================================
# ROUTE: GET /{quotation_id}
# PURPOSE: Get quotation by id
# ============================================================
@router.get("/{quotation_id}", response_model=QuotationResponse)
def get_quotation(quotation_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):

    # quotation = db.query(Quotation).filter(Quotation.id == quotation_id).first()

    quotation = db.query(Quotation).filter(
        Quotation.id == quotation_id,
        Quotation.created_by == current_user.id
    ).first()

    if not quotation:
        raise HTTPException(
            status_code=404,
            detail="Quotation not found"
        )

    return quotation


# ============================================================
# ROUTE: PUT /{quotation_id}
# PURPOSE: Update quotation
# ============================================================
@router.put("/{quotation_id}", response_model=QuotationResponse)
def update_quotation(
    quotation_id: int,
    data: QuotationUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # quotation = db.query(Quotation).filter(Quotation.id == quotation_id).first()

    quotation = db.query(Quotation).filter(
        Quotation.id == quotation_id,
        Quotation.created_by == current_user.id
    ).first()

    if not quotation:
        raise HTTPException(
            status_code=404,
            detail="Quotation not found"
        )

    update_data = data.model_dump(exclude_unset=True)

    for key, value in update_data.items():
        setattr(quotation, key, value)

    db.commit()
    db.refresh(quotation)

    return quotation


# ============================================================
# ROUTE: PATCH /{quotation_id}/status
# PURPOSE: Update quotation status
# ============================================================
@router.patch("/{quotation_id}/status")
def update_status(
    quotation_id: int,
    status: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    # quotation = db.query(Quotation).filter(Quotation.id == quotation_id).first()

    quotation = db.query(Quotation).filter(
        Quotation.id == quotation_id,
        Quotation.created_by == current_user.id
    ).first()

    if not quotation:
        raise HTTPException(
            status_code=404,
            detail="Quotation not found"
        )

    quotation.status = status

    db.commit()

    return {
        "message": "Status updated successfully"
    }


# ============================================================
# ROUTE: GET /{quotation_id}/items
# PURPOSE: Get quotation items
# ============================================================
@router.get("/{quotation_id}/items")
def get_quotation_items(
    quotation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    
    # quotation = db.query(Quotation).filter(Quotation.id == quotation_id).first()
    
    quotation = db.query(Quotation).filter(
        Quotation.id == quotation_id,
        Quotation.created_by == current_user.id
    ).first()

    if not quotation:
        raise HTTPException(
            status_code=404,
            detail="Quotation not found"
        )

    return db.query(QuotationItem).filter(QuotationItem.quotation_id == quotation_id).all()


# ============================================================
# ROUTE: DELETE /{quotation_id}
# PURPOSE: Delete quotation
# ============================================================
@router.delete("/{quotation_id}")
def delete_quotation(
    quotation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    
    # quotation = db.query(Quotation).filter(Quotation.id == quotation_id).first()

    quotation = db.query(Quotation).filter(
        Quotation.id == quotation_id,
        Quotation.created_by == current_user.id
    ).first()

    if not quotation:
        raise HTTPException(
            status_code=404,
            detail="Quotation not found"
        )

    db.query(QuotationItem).filter(QuotationItem.quotation_id == quotation_id).delete()

    db.delete(quotation)

    db.commit()

    return {
        "message": "Quotation deleted successfully"
    }


# ============================================================
# ROUTE: GET /{quotation_id}/pdf
# PURPOSE: Download quotation PDF
# ============================================================
@router.get("/{quotation_id}/pdf")
def download_pdf(
    quotation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    
    # quotation = db.query(Quotation).filter(Quotation.id == quotation_id).first()

    quotation = db.query(Quotation).filter(
        Quotation.id == quotation_id,
        Quotation.created_by == current_user.id
    ).first()

    if not quotation:
        raise HTTPException(
            status_code=404,
            detail="Quotation not found"
        )

    customer = db.query(Customer).filter(Customer.id == quotation.customer_id).first()

    items = db.query(QuotationItem).filter(QuotationItem.quotation_id == quotation.id).all()

    file_path = f"quotation_{quotation.id}.pdf"

    generate_quotation_pdf(
        file_path=file_path,
        quotation=quotation,
        customer=customer,
        items=items
    )

    return FileResponse(path=file_path, filename=file_path, media_type="application/pdf")



@router.post("/{quotation_id}/send")
def send_quotation(
    quotation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    quotation = db.query(Quotation).filter(
        Quotation.id == quotation_id,
        Quotation.created_by == current_user.id
    ).first()

    if not quotation:
        raise HTTPException(
            status_code=404,
            detail="Quotation not found"
        )

    customer = db.query(Customer).filter(
        Customer.id == quotation.customer_id,
        Customer.created_by == current_user.id
    ).first()

    if not customer:
        raise HTTPException(
            status_code=404,
            detail="Customer not found"
        )

    items = db.query(QuotationItem).filter(
        QuotationItem.quotation_id == quotation.id
    ).all()

    file_path = f"quotation_{quotation.id}.pdf"

    generate_quotation_pdf(
        file_path=file_path,
        quotation=quotation,
        customer=customer,
        items=items
    )

    success = send_quotation_email(
        customer_email=customer.email,
        quotation_number=quotation.quotation_number,
        pdf_path=file_path
    )

    if not success:
        raise HTTPException(
            status_code=500,
            detail="Failed to send email"
        )

    quotation.status = "sent"

    db.commit()

    return {
        "message": "Quotation emailed successfully"
    }