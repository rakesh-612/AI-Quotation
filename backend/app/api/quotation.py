# ============================================================
# quotation_router.py
# Handles Quotation CRUD operations.
# ============================================================

import os
import tempfile
from datetime import datetime, timedelta, timezone
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import or_
from fastapi.responses import FileResponse
from starlette.background import BackgroundTask

from app.database.database import get_db
from app.models.quotation import Quotation
from app.models.quotation_item import QuotationItem
from app.models.customer import Customer
from app.models.product import Product
from app.schemas.quotation_schema import (
    QuotationCreate, QuotationUpdate, QuotationResponse)
from app.services.pdf_service import generate_quotation_pdf
from app.services.auth_service import get_current_user
from app.models.user import User
from app.services.mail_service import send_quotation_email

router = APIRouter(prefix="/quotations", tags=["Quotations"])


@router.post("/", response_model=QuotationResponse)
def create_quotation(data: QuotationCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):

    customer = db.query(Customer).filter(
        Customer.id == data.customer_id,
        Customer.created_by == current_user.id
    ).first()

    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    subtotal = 0

    quotation_count = db.query(Quotation).filter(
        Quotation.created_by == current_user.id
    ).count()

    quotation_number = f"QTN-{quotation_count + 1:05d}"

    quotation = Quotation(
        quotation_number=quotation_number,
        customer_id=data.customer_id,
        discount=data.discount,
        tax=data.tax,
        status="draft",
        created_by=current_user.id,
        # NEW (Point 10 enhancement) — defaults to 15 days from now if the
        # caller doesn't specify one, so every quotation has a sensible
        # validity window out of the box instead of being permanently blank.
        valid_until=data.valid_until or (datetime.now(timezone.utc) + timedelta(days=15)),
    )

    db.add(quotation)
    db.commit()
    db.refresh(quotation)

    for item in data.items:

        product = db.query(Product).filter(
            Product.id == item.product_id,
            Product.created_by == current_user.id
        ).first()

        if not product:
            raise HTTPException(status_code=404, detail=f"Product {item.product_id} not found")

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

    query = db.query(Quotation).filter(Quotation.created_by == current_user.id)

    if search:
        query = query.filter(Quotation.quotation_number.ilike(f"%{search}%"))

    if status:
        query = query.filter(Quotation.status == status)

    if customer_id:
        query = query.filter(Quotation.customer_id == customer_id)

    allowed_sort_fields = ["id", "quotation_number", "grand_total", "status"]

    if sort_by not in allowed_sort_fields:
        sort_by = "id"

    column = getattr(Quotation, sort_by)

    if sort_order == "asc":
        query = query.order_by(column.asc())
    else:
        query = query.order_by(column.desc())

    offset = (page - 1) * limit

    return query.offset(offset).limit(limit).all()


@router.get("/{quotation_id}", response_model=QuotationResponse)
def get_quotation(quotation_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):

    quotation = db.query(Quotation).filter(
        Quotation.id == quotation_id,
        Quotation.created_by == current_user.id
    ).first()

    if not quotation:
        raise HTTPException(status_code=404, detail="Quotation not found")

    return quotation


@router.put("/{quotation_id}", response_model=QuotationResponse)
def update_quotation(
    quotation_id: int,
    data: QuotationUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    quotation = db.query(Quotation).filter(
        Quotation.id == quotation_id,
        Quotation.created_by == current_user.id
    ).first()

    if not quotation:
        raise HTTPException(status_code=404, detail="Quotation not found")

    update_data = data.model_dump(exclude_unset=True)

    # FIX: frontend clamps discount/tax to >= 0, but that doesn't protect
    # this endpoint from a direct API call (Postman, another client, a
    # bypassed frontend) sending a negative value, which would silently
    # produce a nonsensical grand_total below.
    if update_data.get("discount", 0) < 0:
        raise HTTPException(status_code=400, detail="Discount cannot be negative")
    if update_data.get("tax", 0) < 0:
        raise HTTPException(status_code=400, detail="Tax cannot be negative")

    for key, value in update_data.items():
        setattr(quotation, key, value)

    # FIX: editing discount/tax via PUT previously left subtotal/grand_total
    # stale — the UI's Edit panel (discount/tax) would save successfully but
    # the displayed Grand Total wouldn't reflect the new values until the
    # quotation was refetched from a route that recalculated it (it never
    # was). Recompute whenever discount or tax change.
    if "discount" in update_data or "tax" in update_data:
        tax_amount = ((quotation.subtotal - quotation.discount) * quotation.tax) / 100
        quotation.grand_total = quotation.subtotal - quotation.discount + tax_amount

    db.commit()
    db.refresh(quotation)

    return quotation


@router.post("/{quotation_id}/duplicate", response_model=QuotationResponse)
def duplicate_quotation(
    quotation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Creates a new draft quotation copying the customer, discount, tax, and
    all line items (at their original unit prices) from an existing one.
    Useful for re-quoting a repeat customer or correcting a sent quotation
    without losing the original record (which stays untouched).
    """

    original = db.query(Quotation).filter(
        Quotation.id == quotation_id,
        Quotation.created_by == current_user.id
    ).first()

    if not original:
        raise HTTPException(status_code=404, detail="Quotation not found")

    original_items = db.query(QuotationItem).filter(
        QuotationItem.quotation_id == original.id
    ).all()

    quotation_count = db.query(Quotation).filter(
        Quotation.created_by == current_user.id
    ).count()
    quotation_number = f"QTN-{quotation_count + 1:05d}"

    new_quotation = Quotation(
        quotation_number=quotation_number,
        customer_id=original.customer_id,
        discount=original.discount,
        tax=original.tax,
        status="draft",
        created_by=current_user.id,
        valid_until=datetime.now(timezone.utc) + timedelta(days=15),
    )
    db.add(new_quotation)
    db.commit()
    db.refresh(new_quotation)

    subtotal = 0
    for item in original_items:
        line_total = item.unit_price * item.quantity
        subtotal += line_total
        db.add(QuotationItem(
            quotation_id=new_quotation.id,
            product_id=item.product_id,
            quantity=item.quantity,
            unit_price=item.unit_price,
            line_total=line_total,
        ))

    tax_amount = ((subtotal - new_quotation.discount) * new_quotation.tax) / 100
    new_quotation.subtotal = subtotal
    new_quotation.grand_total = subtotal - new_quotation.discount + tax_amount

    db.commit()
    db.refresh(new_quotation)

    return new_quotation


@router.patch("/{quotation_id}/status")
def update_status(
    quotation_id: int,
    status: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    quotation = db.query(Quotation).filter(
        Quotation.id == quotation_id,
        Quotation.created_by == current_user.id
    ).first()

    if not quotation:
        raise HTTPException(status_code=404, detail="Quotation not found")

    quotation.status = status
    db.commit()

    return {"message": "Status updated successfully"}


@router.get("/{quotation_id}/items")
def get_quotation_items(
    quotation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    quotation = db.query(Quotation).filter(
        Quotation.id == quotation_id,
        Quotation.created_by == current_user.id
    ).first()

    if not quotation:
        raise HTTPException(status_code=404, detail="Quotation not found")

    return db.query(QuotationItem).filter(QuotationItem.quotation_id == quotation_id).all()


@router.post("/{quotation_id}/duplicate", response_model=QuotationResponse)
def duplicate_quotation(
    quotation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    NEW (Point 10 enhancement) — clones an existing quotation: same
    customer, items, discount, and tax, but a fresh quotation_number,
    created_at, valid_until (15 days out), and status reset to "draft".
    Useful for re-quoting a repeat customer without re-entering everything.
    """

    source = db.query(Quotation).filter(
        Quotation.id == quotation_id,
        Quotation.created_by == current_user.id
    ).first()

    if not source:
        raise HTTPException(status_code=404, detail="Quotation not found")

    source_items = db.query(QuotationItem).filter(
        QuotationItem.quotation_id == source.id
    ).all()

    quotation_count = db.query(Quotation).filter(
        Quotation.created_by == current_user.id
    ).count()
    quotation_number = f"QTN-{quotation_count + 1:05d}"

    clone = Quotation(
        quotation_number=quotation_number,
        customer_id=source.customer_id,
        discount=source.discount,
        tax=source.tax,
        status="draft",
        created_by=current_user.id,
        valid_until=datetime.now(timezone.utc) + timedelta(days=15),
        subtotal=source.subtotal,
        grand_total=source.grand_total,
    )
    db.add(clone)
    db.commit()
    db.refresh(clone)

    for item in source_items:
        db.add(QuotationItem(
            quotation_id=clone.id,
            product_id=item.product_id,
            quantity=item.quantity,
            unit_price=item.unit_price,
            line_total=item.line_total,
        ))
    db.commit()
    db.refresh(clone)

    return clone


@router.delete("/{quotation_id}")
def delete_quotation(
    quotation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    quotation = db.query(Quotation).filter(
        Quotation.id == quotation_id,
        Quotation.created_by == current_user.id
    ).first()

    if not quotation:
        raise HTTPException(status_code=404, detail="Quotation not found")

    db.query(QuotationItem).filter(QuotationItem.quotation_id == quotation_id).delete()
    db.delete(quotation)
    db.commit()

    return {"message": "Quotation deleted successfully"}


@router.get("/{quotation_id}/pdf")
def download_pdf(
    quotation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    quotation = db.query(Quotation).filter(
        Quotation.id == quotation_id,
        Quotation.created_by == current_user.id
    ).first()

    if not quotation:
        raise HTTPException(status_code=404, detail="Quotation not found")

    customer = db.query(Customer).filter(Customer.id == quotation.customer_id).first()
    items = db.query(QuotationItem).filter(QuotationItem.quotation_id == quotation.id).all()

    # FIX: unique path per request instead of a shared relative filename
    # that concurrent requests could race on. Cleaned up after the
    # response is sent via BackgroundTask.
    file_name = f"quotation_{quotation.id}_{uuid4().hex}.pdf"
    file_path = os.path.join(tempfile.gettempdir(), file_name)

    generate_quotation_pdf(file_path=file_path, quotation=quotation, customer=customer, items=items)

    return FileResponse(
        path=file_path,
        filename=f"quotation_{quotation.quotation_number}.pdf",
        media_type="application/pdf",
        background=BackgroundTask(os.remove, file_path),
    )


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
        raise HTTPException(status_code=404, detail="Quotation not found")

    customer = db.query(Customer).filter(
        Customer.id == quotation.customer_id,
        Customer.created_by == current_user.id
    ).first()

    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    # FIX: previously this fell through to send_quotation_email with
    # customer.email possibly None, which would fail obscurely inside the
    # Brevo SDK and surface as a generic "Failed to send email" 500 with no
    # indication of the real cause. Now it's a clear, actionable 400.
    if not customer.email:
        raise HTTPException(
            status_code=400,
            detail="This customer has no email address on file. Add one before sending."
        )

    items = db.query(QuotationItem).filter(QuotationItem.quotation_id == quotation.id).all()

    file_name = f"quotation_{quotation.id}_{uuid4().hex}.pdf"
    file_path = os.path.join(tempfile.gettempdir(), file_name)

    generate_quotation_pdf(file_path=file_path, quotation=quotation, customer=customer, items=items)

    success = send_quotation_email(
        customer_email=customer.email,
        quotation_number=quotation.quotation_number,
        pdf_path=file_path
    )

    os.remove(file_path)

    if not success:
        raise HTTPException(status_code=500, detail="Failed to send email")

    quotation.status = "sent"
    db.commit()

    return {"message": "Quotation emailed successfully"}