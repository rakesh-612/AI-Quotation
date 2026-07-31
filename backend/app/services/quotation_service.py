# ============================================================
# quotation_service.py
# Shared quotation logic: numbering and money.
#
# FIX (code quality): create_quotation and duplicate_quotation carried the
# *same* numbering bug (C-1) because the logic was copy-pasted between them,
# and the totals calculation appeared three separate times. Extracting both
# means there is now exactly one place for each rule to be right or wrong.
# ============================================================

from dataclasses import dataclass


def build_quotation_number(user_id: int, quotation_id: int) -> str:
    """
    Build the human-facing quotation number.

    FIX (C-1): the previous scheme was f"QTN-{per_user_count + 1:05d}" against
    a *globally* unique column. Three failure modes fell out of that:

      1. User A's first quotation and user B's first quotation both computed
         to QTN-00001, so the second tenant to ever create one hit an
         unhandled IntegrityError and got a raw 500. The app was effectively
         single-user.
      2. For a single user, deleting a quotation lowered the count, so the
         next create regenerated a number that already existed.
      3. Two concurrent creates read the same count and produced the same
         number.

    Deriving the number from the DB-assigned primary key removes all three:
    ids are monotonic, never reused after a delete, and allocated by the
    database rather than by a read-then-write in application code. The
    user_id prefix keeps numbers readable and tenant-scoped, matching the
    per-user uniqueness constraint on the model.
    """

    return f"QTN-{user_id:04d}-{quotation_id:05d}"


@dataclass(frozen=True)
class QuotationTotals:
    subtotal: float
    tax_amount: float
    grand_total: float


def calculate_totals(subtotal: float, discount: float, tax_percent: float) -> QuotationTotals:
    """
    Compute tax and grand total from a subtotal, a flat discount, and a GST
    percentage.

    Rounded to 2 decimal places because these are currency amounts that get
    printed on a document and summed into dashboard revenue - leaving raw
    binary-float residue in them means the PDF and the dashboard can disagree
    in the last paisa.
    """

    taxable = subtotal - discount
    tax_amount = (taxable * tax_percent) / 100
    grand_total = taxable + tax_amount

    return QuotationTotals(
        subtotal=round(subtotal, 2),
        tax_amount=round(tax_amount, 2),
        grand_total=round(grand_total, 2),
    )
