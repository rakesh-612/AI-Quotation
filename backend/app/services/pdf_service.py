# ============================================================
# pdf_service.py
# Quotation PDF generation.
# ============================================================

import logging
import os
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle

logger = logging.getLogger(__name__)

# ------------------------------------------------------------
# Font. reportlab's base-14 fonts (Helvetica etc.) have no Rupee glyph, so
# register DejaVu Sans (which does) when available and fall back to a plain
# "Rs." prefix otherwise, so the PDF never errors or shows a missing-glyph box.
# ------------------------------------------------------------
_DEJAVU_CANDIDATES = [
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "/usr/share/fonts/dejavu/DejaVuSans.ttf",
    "/System/Library/Fonts/Supplemental/DejaVu Sans.ttf",
]
_DEJAVU_BOLD_CANDIDATES = [
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf",
]

_FONT_NAME = "Helvetica"
_FONT_BOLD = "Helvetica-Bold"
_RUPEE_SAFE = False

for _path in _DEJAVU_CANDIDATES:
    if os.path.exists(_path):
        try:
            pdfmetrics.registerFont(TTFont("DejaVuSans", _path))
            _FONT_NAME = "DejaVuSans"
            _RUPEE_SAFE = True
            for _bpath in _DEJAVU_BOLD_CANDIDATES:
                if os.path.exists(_bpath):
                    pdfmetrics.registerFont(TTFont("DejaVuSans-Bold", _bpath))
                    _FONT_BOLD = "DejaVuSans-Bold"
                    break
            else:
                _FONT_BOLD = "DejaVuSans"
            break
        except Exception as e:
            logger.warning("Failed to register PDF font %s: %s", _path, e)

if not _RUPEE_SAFE:
    logger.warning(
        "No Unicode font found for the Rupee symbol; falling back to 'Rs.' "
        "prefix. Install 'fonts-dejavu-core' on the deployment image to "
        "render the actual symbol."
    )


def _money(amount) -> str:
    symbol = "\u20b9" if _RUPEE_SAFE else "Rs."
    return f"{symbol} {Number(amount)}"


def Number(amount) -> str:
    try:
        return f"{float(amount or 0):,.2f}"
    except (TypeError, ValueError):
        return "0.00"


def _p(text) -> str:
    """
    Escape a value for reportlab's Paragraph mini-markup.

    FIX (M-1): Paragraph parses its input as a tiny HTML-like dialect, and
    user-supplied names were interpolated raw. A customer or product name
    containing "<" (common in Indian B2B names like "M/s <Traders", or size
    specs like "<10mm") raised a ValueError deep in the parser, turning both
    GET /{id}/pdf and POST /{id}/send into a 500 - leaving the quotation
    permanently undeliverable with no clue why. Every interpolated value is
    now escaped.
    """
    return escape(str(text if text is not None else ""))


def generate_quotation_pdf(file_path: str, quotation, customer, items, company=None):
    """
    Render a quotation to `file_path`.

    - All user-supplied text is escaped (M-1).
    - Line items render as a real table, using each item's snapshotted
      product_name/hsn_code/gst_rate (M-1), so the customer sees product
      names rather than "Product ID: 12", and a reprint after a product is
      renamed/deleted still matches the original.
    - When company settings exist, the document is branded with the seller's
      name, GSTIN and address header.
    """

    styles = getSampleStyleSheet()
    for style_name in ("Title", "Normal", "Heading2", "Heading3"):
        styles[style_name].fontName = _FONT_NAME
    styles["Title"].fontName = _FONT_BOLD
    styles["Heading2"].fontName = _FONT_BOLD

    pdf = SimpleDocTemplate(
        file_path, pagesize=A4,
        topMargin=18 * mm, bottomMargin=18 * mm,
        leftMargin=18 * mm, rightMargin=18 * mm,
    )

    elements = []

    # --- Seller header (branded, if settings exist) ---
    if company is not None and (company.company_name or company.gstin or company.address):
        if company.company_name:
            elements.append(Paragraph(_p(company.company_name), styles["Heading2"]))
        meta = []
        if company.gstin:
            meta.append(f"GSTIN: {_p(company.gstin)}")
        if company.address:
            meta.append(_p(company.address))
        if meta:
            elements.append(Paragraph("<br/>".join(meta), styles["Normal"]))
        elements.append(Spacer(1, 12))

    # --- Title ---
    elements.append(Paragraph("QUOTATION", styles["Title"]))
    elements.append(Spacer(1, 14))

    # --- Meta / customer ---
    elements.append(Paragraph(f"Quotation Number: {_p(quotation.quotation_number)}", styles["Normal"]))
    if customer is not None:
        elements.append(Paragraph(f"Customer: {_p(customer.company_name)}", styles["Normal"]))
        elements.append(Paragraph(f"Contact Person: {_p(customer.contact_person)}", styles["Normal"]))
        if getattr(customer, "gstin", None):
            elements.append(Paragraph(f"Customer GSTIN: {_p(customer.gstin)}", styles["Normal"]))
    elements.append(Spacer(1, 16))

    # --- Line items table ---
    header = ["#", "Description", "HSN", "Qty", "Unit Price", "GST%", "Amount"]
    table_data = [header]
    for idx, item in enumerate(items, start=1):
        name = getattr(item, "product_name", None) or f"Product #{item.product_id}"
        hsn = getattr(item, "hsn_code", None) or "-"
        gst = getattr(item, "gst_rate", None)
        gst_str = f"{gst:g}%" if gst is not None else "-"
        table_data.append([
            str(idx),
            Paragraph(_p(name), styles["Normal"]),
            _p(hsn),
            str(item.quantity),
            _money(item.unit_price),
            gst_str,
            _money(item.line_total),
        ])

    table = Table(table_data, colWidths=[10 * mm, 55 * mm, 20 * mm, 14 * mm, 26 * mm, 16 * mm, 27 * mm])
    table.setStyle(TableStyle([
        ("FONTNAME", (0, 0), (-1, -1), _FONT_NAME),
        ("FONTNAME", (0, 0), (-1, 0), _FONT_BOLD),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#2563eb")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("ALIGN", (3, 0), (-1, -1), "RIGHT"),
        ("ALIGN", (0, 0), (0, -1), "CENTER"),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f1f5f9")]),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#e2e8f0")),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))
    elements.append(table)
    elements.append(Spacer(1, 16))

    # --- Totals (right-aligned mini-table) ---
    totals_rows = [
        ["Subtotal", _money(quotation.subtotal)],
        ["Discount", _money(quotation.discount)],
        [f"GST ({Number(quotation.tax)}%)", _money((quotation.grand_total or 0) - (quotation.subtotal or 0) + (quotation.discount or 0))],
        ["Grand Total", _money(quotation.grand_total)],
    ]
    totals = Table(totals_rows, colWidths=[40 * mm, 40 * mm], hAlign="RIGHT")
    totals.setStyle(TableStyle([
        ("FONTNAME", (0, 0), (-1, -1), _FONT_NAME),
        ("FONTNAME", (0, -1), (-1, -1), _FONT_BOLD),
        ("FONTSIZE", (0, 0), (-1, -1), 10),
        ("ALIGN", (1, 0), (1, -1), "RIGHT"),
        ("LINEABOVE", (0, -1), (-1, -1), 0.75, colors.HexColor("#334155")),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    elements.append(totals)

    pdf.build(elements)
