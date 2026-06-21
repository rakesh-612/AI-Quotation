# ============================================================
# pdf_service.py
# Handles quotation PDF generation.
# ============================================================

import os

# --- Third-party imports ---
from reportlab.platypus import (SimpleDocTemplate, Paragraph, Spacer)
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont


# ============================================================
# FIX: reportlab's built-in base-14 fonts (Helvetica, Times, etc.) do NOT
# include the ₹ (Indian Rupee) glyph — every "₹ {amount}" string in this
# file was silently rendering as a missing-glyph box (or raising a
# UnicodeEncodeError on some reportlab/font-backend combinations) instead
# of an actual rupee sign. DejaVu Sans does include U+20B9 (₹) and ships
# as a common system font on most Linux deployment images (Render,
# most Docker base images, etc.) — registering it here if available, and
# falling back to Helvetica (with the ₹ symbol stripped to avoid the
# rendering error) only if no Unicode font can be found at all.
# ============================================================

_DEJAVU_CANDIDATES = [
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "/usr/share/fonts/dejavu/DejaVuSans.ttf",
    "/System/Library/Fonts/Supplemental/DejaVu Sans.ttf",
]

_FONT_NAME = "Helvetica"
_RUPEE_SAFE = False

for _path in _DEJAVU_CANDIDATES:
    if os.path.exists(_path):
        try:
            pdfmetrics.registerFont(TTFont("DejaVuSans", _path))
            _FONT_NAME = "DejaVuSans"
            _RUPEE_SAFE = True
            break
        except Exception as e:
            print(f"[PDF font warning] Failed to register {_path}: {e}")

if not _RUPEE_SAFE:
    print(
        "[PDF font warning] No Unicode font found for the ₹ symbol. "
        "Falling back to 'Rs.' prefix so PDFs don't error or show a "
        "missing-glyph box. Install the 'fonts-dejavu-core' package "
        "(e.g. `apt-get install fonts-dejavu-core`) on the deployment "
        "image to render the actual ₹ symbol."
    )


def _money(amount) -> str:
    """Formats a currency amount, using ₹ when a Unicode font is
    registered and available, or a plain 'Rs.' prefix otherwise so the
    PDF never fails to render or shows a blank glyph box."""
    symbol = "₹" if _RUPEE_SAFE else "Rs."
    return f"{symbol} {amount}"


# ============================================================
# FUNCTION: generate_quotation_pdf
# PURPOSE: Generate quotation PDF
# ============================================================
def generate_quotation_pdf(file_path: str, quotation, customer, items):

    pdf = SimpleDocTemplate(file_path)

    styles = getSampleStyleSheet()
    # Apply the Unicode-capable font (when available) to every style used
    # below, so ₹ renders consistently across the title, body, and totals.
    for style_name in ("Title", "Normal", "Heading2"):
        styles[style_name].fontName = _FONT_NAME

    elements = []

    # Title
    elements.append(Paragraph("QUOTATION", styles["Title"]))

    elements.append(Spacer(1, 20))

    # Quotation Number
    elements.append(
        Paragraph(f"Quotation Number: {quotation.quotation_number}", styles["Normal"]))

    # Customer
    elements.append(
        Paragraph(
            f"Customer: {customer.company_name}",
            styles["Normal"]
        )
    )

    elements.append(
        Paragraph(
            f"Contact Person: {customer.contact_person}",
            styles["Normal"]
        )
    )

    elements.append(Spacer(1, 20))

    # Products
    for item in items:

        elements.append(
            Paragraph(
                f"Product ID: {item.product_id}",
                styles["Normal"]
            )
        )

        elements.append(
            Paragraph(
                f"Quantity: {item.quantity}",
                styles["Normal"]
            )
        )

        elements.append(
            Paragraph(
                f"Price: {_money(item.unit_price)}",
                styles["Normal"]
            )
        )

        elements.append(
            Paragraph(
                f"Total: {_money(item.line_total)}",
                styles["Normal"]
            )
        )

        elements.append(Spacer(1, 10))

    elements.append(Spacer(1, 20))

    # Summary
    elements.append(
        Paragraph(
            f"Subtotal: {_money(quotation.subtotal)}",
            styles["Normal"]
        )
    )

    elements.append(
        Paragraph(
            f"Discount: {_money(quotation.discount)}",
            styles["Normal"]
        )
    )

    elements.append(
        Paragraph(
            f"GST: {quotation.tax} %",
            styles["Normal"]
        )
    )

    elements.append(
        Paragraph(
            f"Grand Total: {_money(quotation.grand_total)}",
            styles["Heading2"]
        )
    )

    pdf.build(elements)
