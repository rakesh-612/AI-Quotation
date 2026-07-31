# ============================================================
# quotation.py
# Handles Quotation CRUD operations.
# ============================================================

import logging
import os
import tempfile
from uuid import uuid4
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_, func
from sqlalchemy.exc import IntegrityError
from fastapi.responses import FileResponse
from starlette.background import BackgroundTask

from app.database.database import get_db
from app.models.quotation import Quotation
from app.models.quotation_item import QuotationItem
from app.models.customer import Customer
from app.models.product import Product
from app.schemas.quotation_schema import (
    QuotationCreate,
    QuotationUpdate,
    QuotationResponse,
    QuotationItemResponse,
    QuotationStatus,
    PaginatedQuotations,
)
from app.services.pdf_service import generate_quotation_pdf
from app.services.auth_service import get_current_user
from app.models.user import User
from app.models.company_settings_model import CompanySettings
from app.services.mail_service import send_quotation_email

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/quotations", tags=["Quotations"])


# ------------------------------------------------------------
# Shared helpers - extracted so the create and duplicate paths can't drift
# out of sync (they used to contain copy-pasted, separately-buggy versions
# of the numbering and totals logic).
# ------------------------------------------------------------
def _calculate_totals(subtotal: float, discount: float, tax: float) -> tuple[float, float]:
    """Return (tax_amount, grand_total) from a subtotal, discount and GST %."""
    tax_amount = ((subtotal - discount) * tax) / 100
    grand_total = subtotal - discount + tax_amount
    return tax_amount, grand_total


def _assign_quotation_number(quotation: Quotation, user_id: int) -> None:
    """
    Derive the human-facing number from the DB-assigned primary key.

    FIX (C-1): the old scheme was f"QTN-{per_user_count + 1:05d}", which
    collided across tenants (every user's first quotation was QTN-00001, and
    the column was globally unique -> IntegrityError -> 500 for the second
    tenant), collided for a single user after a delete, and raced between two
    concurrent creates. Deriving from the auto-increment id is monotonic,
    gap-safe, and concurrency-safe; namespacing by user keeps the number
    readable and unique per tenant (see the model's UniqueConstraint).

    The caller must db.flush() first so quotation.id is populated.
    """
    quotation.quotation_number = f"QTN-{user_id:04d}-{quotation.id:05d}"


def _customer_name_map(db: Session, quotations) -> dict:
    """Resolve customer_id -> company_name for a batch of quotations in one query."""
    ids = {q.customer_id for q in quotations if q.customer_id is not None}
    if not ids:
        return {}
    rows = db.query(Customer.id, Customer.company_name).filter(Customer.id.in_(ids)).all()
    return {cid: name for cid, name in rows}


def _to_response(quotation: Quotation, name_map: dict) -> QuotationResponse:
    data = QuotationResponse.model_validate(quotation)
    data.customer_name = name_map.get(quotation.customer_id)
    return data


# ============================================================
# ROUTE: POST /  - create a quotation
# ============================================================
@router.post("/", response_model=QuotationResponse)
def create_quotation(
    data: QuotationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Validate everything first, then write the header and all line items in a
    single atomic transaction.

    FIX (H-4): the header used to be committed BEFORE the items were
    validated, so a bad product_id partway through left an orphaned draft
    quotation with a zero total and no items - which still appeared in lists,
    counted toward the dashboard, and consumed a number (feeding C-1). Now
    nothing is written until every product resolves and every amount checks
    out.

    FIX (H-6): discount is bounded by the subtotal here (the schema can't see
    it), preventing a negative grand total and negative GST.
    """

    customer = db.query(Customer).filter(
        Customer.id == data.customer_id,
        Customer.created_by == current_user.id,
    ).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    # 1. Resolve and validate ALL products before writing anything.
    resolved = []
    for item in data.items:
        product = db.query(Product).filter(
            Product.id == item.product_id,
            Product.created_by == current_user.id,
        ).first()
        if not product:
            raise HTTPException(status_code=404, detail=f"Product {item.product_id} not found")
        resolved.append((product, item.quantity))

    subtotal = sum(p.unit_price * q for p, q in resolved)

    # 2. Money sanity (H-6). Schema already guarantees discount/tax >= 0 and
    #    tax <= 100; only the subtotal-relative bound needs the data here.
    if data.discount > subtotal:
        raise HTTPException(status_code=400, detail="Discount cannot exceed the subtotal.")

    _, grand_total = _calculate_totals(subtotal, data.discount, data.tax)

    # 3. Single atomic write.
    try:
        quotation = Quotation(
            quotation_number=f"TMP-{uuid4().hex}",  # placeholder; overwritten after flush from the real id
            customer_id=data.customer_id,
            discount=data.discount,
            tax=data.tax,
            subtotal=subtotal,
            grand_total=grand_total,
            status="draft",
            created_by=current_user.id,
            valid_until=data.valid_until or (datetime.now(timezone.utc) + timedelta(days=15)),
        )
        db.add(quotation)
        db.flush()  # populate quotation.id without committing
        _assign_quotation_number(quotation, current_user.id)

        for product, qty in resolved:
            db.add(QuotationItem(
                quotation_id=quotation.id,
                product_id=product.id,
                product_name=product.name,
                hsn_code=product.hsn_code,
                gst_rate=product.gst_rate,
                quantity=qty,
                unit_price=product.unit_price,
                line_total=product.unit_price * qty,
            ))
        db.commit()
    except IntegrityError:
        db.rollback()
        logger.exception("IntegrityError creating quotation for user %s", current_user.id)
        raise HTTPException(status_code=409, detail="Could not create quotation, please retry.")
    except Exception:
        db.rollback()
        raise

    db.refresh(quotation)
    return _to_response(quotation, {data.customer_id: customer.company_name})


# ============================================================
# ROUTE: GET /  - list quotations (search, filter, paginate)
# ============================================================
@router.get("/", response_model=PaginatedQuotations)
def get_quotations(
    search: str | None = None,
    status: QuotationStatus | None = None,
    customer_id: int | None = None,
    # FIX (M-4, M-5): page/limit are bounded by Query constraints, so
    # page=0 (negative OFFSET -> 500) and limit=100000000 (table dump ->
    # DoS) both become clean 422s instead.
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=100),
    sort_by: str = "id",
    sort_order: str = "desc",
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    base = db.query(Quotation).filter(Quotation.created_by == current_user.id)

    # FIX (M-2): search now joins to Customer server-side, so typing a
    # customer name actually returns rows. Previously only the quotation
    # number was searched, and the frontend's client-side customer-name
    # filter ran over an already-empty result set - so it never matched.
    if search:
        base = base.outerjoin(Customer, Quotation.customer_id == Customer.id).filter(
            or_(
                Quotation.quotation_number.ilike(f"%{search}%"),
                Customer.company_name.ilike(f"%{search}%"),
                Customer.contact_person.ilike(f"%{search}%"),
            )
        )

    if status:
        base = base.filter(Quotation.status == status.value)

    if customer_id:
        base = base.filter(Quotation.customer_id == customer_id)

    total = base.count()

    allowed_sort_fields = ["id", "quotation_number", "grand_total", "status", "created_at"]
    if sort_by not in allowed_sort_fields:
        sort_by = "id"
    column = getattr(Quotation, sort_by)
    base = base.order_by(column.asc() if sort_order.lower() == "asc" else column.desc())

    offset = (page - 1) * limit
    rows = base.offset(offset).limit(limit).all()

    name_map = _customer_name_map(db, rows)
    return PaginatedQuotations(
        items=[_to_response(q, name_map) for q in rows],
        total=total,
        page=page,
        limit=limit,
    )


@router.get("/{quotation_id}", response_model=QuotationResponse)
def get_quotation(
    quotation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    quotation = db.query(Quotation).filter(
        Quotation.id == quotation_id,
        Quotation.created_by == current_user.id,
    ).first()
    if not quotation:
        raise HTTPException(status_code=404, detail="Quotation not found")
    return _to_response(quotation, _customer_name_map(db, [quotation]))


@router.put("/{quotation_id}", response_model=QuotationResponse)
def update_quotation(
    quotation_id: int,
    data: QuotationUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    quotation = db.query(Quotation).filter(
        Quotation.id == quotation_id,
        Quotation.created_by == current_user.id,
    ).first()
    if not quotation:
        raise HTTPException(status_code=404, detail="Quotation not found")

    update_data = data.model_dump(exclude_unset=True)

    # Status arrives as a QuotationStatus enum - store its string value.
    if "status" in update_data and update_data["status"] is not None:
        update_data["status"] = (
            update_data["status"].value
            if isinstance(update_data["status"], QuotationStatus)
            else update_data["status"]
        )

    for key, value in update_data.items():
        setattr(quotation, key, value)

    # Recompute totals whenever discount or tax changed, and re-check the
    # subtotal-relative discount bound (H-6) now that the new value is applied.
    if "discount" in update_data or "tax" in update_data:
        if quotation.discount > quotation.subtotal:
            db.rollback()
            raise HTTPException(status_code=400, detail="Discount cannot exceed the subtotal.")
        _, quotation.grand_total = _calculate_totals(
            quotation.subtotal, quotation.discount, quotation.tax
        )

    db.commit()
    db.refresh(quotation)
    return _to_response(quotation, _customer_name_map(db, [quotation]))


# ============================================================
# ROUTE: POST /{id}/duplicate  - clone into a fresh draft
# ============================================================
@router.post("/{quotation_id}/duplicate", response_model=QuotationResponse)
def duplicate_quotation(
    quotation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Clone a quotation's customer, discount, tax, and line items into a new
    draft. Atomic, and shares the numbering/totals helpers with create so it
    can't reintroduce the C-1 collision the old copy-pasted version had.
    """

    original = db.query(Quotation).filter(
        Quotation.id == quotation_id,
        Quotation.created_by == current_user.id,
    ).first()
    if not original:
        raise HTTPException(status_code=404, detail="Quotation not found")

    original_items = db.query(QuotationItem).filter(
        QuotationItem.quotation_id == original.id
    ).all()
    if not original_items:
        raise HTTPException(status_code=400, detail="This quotation has no items to duplicate.")

    subtotal = sum(i.unit_price * i.quantity for i in original_items)
    _, grand_total = _calculate_totals(subtotal, original.discount, original.tax)

    try:
        new_q = Quotation(
            quotation_number=f"TMP-{uuid4().hex}",  # placeholder; overwritten after flush
            customer_id=original.customer_id,
            discount=original.discount,
            tax=original.tax,
            subtotal=subtotal,
            grand_total=grand_total,
            status="draft",
            created_by=current_user.id,
            valid_until=datetime.now(timezone.utc) + timedelta(days=15),
        )
        db.add(new_q)
        db.flush()
        _assign_quotation_number(new_q, current_user.id)

        for item in original_items:
            db.add(QuotationItem(
                quotation_id=new_q.id,
                product_id=item.product_id,
                product_name=item.product_name,
                hsn_code=item.hsn_code,
                gst_rate=item.gst_rate,
                quantity=item.quantity,
                unit_price=item.unit_price,
                line_total=item.unit_price * item.quantity,
            ))
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Could not duplicate quotation, please retry.")
    except Exception:
        db.rollback()
        raise

    db.refresh(new_q)
    return _to_response(new_q, _customer_name_map(db, [new_q]))


# ============================================================
# ROUTE: PATCH /{id}/status
# ============================================================
@router.patch("/{quotation_id}/status")
def update_status(
    quotation_id: int,
    # FIX (H-8): typed as the enum, so FastAPI rejects any value outside
    # {draft, sent, approved, rejected} with a 422 listing the allowed set,
    # instead of persisting arbitrary strings that broke the dashboard counts.
    status: QuotationStatus,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    quotation = db.query(Quotation).filter(
        Quotation.id == quotation_id,
        Quotation.created_by == current_user.id,
    ).first()
    if not quotation:
        raise HTTPException(status_code=404, detail="Quotation not found")

    quotation.status = status.value
    db.commit()
    return {"message": "Status updated successfully"}


@router.get("/{quotation_id}/items", response_model=list[QuotationItemResponse])
def get_quotation_items(
    quotation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    quotation = db.query(Quotation).filter(
        Quotation.id == quotation_id,
        Quotation.created_by == current_user.id,
    ).first()
    if not quotation:
        raise HTTPException(status_code=404, detail="Quotation not found")

    return db.query(QuotationItem).filter(
        QuotationItem.quotation_id == quotation_id
    ).all()


@router.delete("/{quotation_id}")
def delete_quotation(
    quotation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    quotation = db.query(Quotation).filter(
        Quotation.id == quotation_id,
        Quotation.created_by == current_user.id,
    ).first()
    if not quotation:
        raise HTTPException(status_code=404, detail="Quotation not found")

    db.query(QuotationItem).filter(QuotationItem.quotation_id == quotation_id).delete()
    db.delete(quotation)
    db.commit()
    return {"message": "Quotation deleted successfully"}


# ------------------------------------------------------------
# PDF helpers - both endpoints load company settings so the document can be
# branded with the user's own header (see pdf_service.py).
# ------------------------------------------------------------
def _company_settings(db: Session, user_id: int) -> CompanySettings | None:
    return db.query(CompanySettings).filter(
        CompanySettings.created_by == user_id
    ).first()


@router.get("/{quotation_id}/pdf")
def download_pdf(
    quotation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    quotation = db.query(Quotation).filter(
        Quotation.id == quotation_id,
        Quotation.created_by == current_user.id,
    ).first()
    if not quotation:
        raise HTTPException(status_code=404, detail="Quotation not found")

    customer = db.query(Customer).filter(Customer.id == quotation.customer_id).first()
    items = db.query(QuotationItem).filter(QuotationItem.quotation_id == quotation.id).all()
    company = _company_settings(db, current_user.id)

    file_name = f"quotation_{quotation.id}_{uuid4().hex}.pdf"
    file_path = os.path.join(tempfile.gettempdir(), file_name)

    # generate_quotation_pdf now escapes all user data (M-1) and can't be
    # made to raise by a "<" in a name, so this won't 500 mid-download.
    generate_quotation_pdf(
        file_path=file_path,
        quotation=quotation,
        customer=customer,
        items=items,
        company=company,
    )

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
    current_user: User = Depends(get_current_user),
):
    quotation = db.query(Quotation).filter(
        Quotation.id == quotation_id,
        Quotation.created_by == current_user.id,
    ).first()
    if not quotation:
        raise HTTPException(status_code=404, detail="Quotation not found")

    customer = db.query(Customer).filter(
        Customer.id == quotation.customer_id,
        Customer.created_by == current_user.id,
    ).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    if not customer.email:
        raise HTTPException(
            status_code=400,
            detail="This customer has no email address on file. Add one before sending.",
        )

    items = db.query(QuotationItem).filter(QuotationItem.quotation_id == quotation.id).all()
    company = _company_settings(db, current_user.id)

    file_name = f"quotation_{quotation.id}_{uuid4().hex}.pdf"
    file_path = os.path.join(tempfile.gettempdir(), file_name)

    generate_quotation_pdf(
        file_path=file_path,
        quotation=quotation,
        customer=customer,
        items=items,
        company=company,
    )

    try:
        success = send_quotation_email(
            customer_email=customer.email,
            quotation_number=quotation.quotation_number,
            pdf_path=file_path,
        )
    finally:
        if os.path.exists(file_path):
            os.remove(file_path)

    if not success:
        raise HTTPException(status_code=503, detail="Failed to send email. Please try again.")

    quotation.status = "sent"
    db.commit()
    return {"message": "Quotation emailed successfully"}
