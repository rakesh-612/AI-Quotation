# ============================================================
# pdf_service.py
# Handles quotation PDF generation.
# ============================================================

# --- Third-party imports ---
from reportlab.platypus import (SimpleDocTemplate, Paragraph, Spacer)

from reportlab.lib.styles import getSampleStyleSheet


# ============================================================
# FUNCTION: generate_quotation_pdf
# PURPOSE: Generate quotation PDF
# ============================================================
def generate_quotation_pdf(file_path: str, quotation, customer, items):

    pdf = SimpleDocTemplate(file_path)

    styles = getSampleStyleSheet()

    elements = []

    # Title
    elements.append(Paragraph("QUOTATION", styles["Title"]))

    elements.append(Spacer(1, 20))

    # Quotation Number
    elements.append(Paragraph(f"Quotation Number: {quotation.quotation_number}", styles["Normal"]))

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
                f"Price: ₹ {item.unit_price}",
                styles["Normal"]
            )
        )

        elements.append(
            Paragraph(
                f"Total: ₹ {item.line_total}",
                styles["Normal"]
            )
        )

        elements.append(Spacer(1, 10))

    elements.append(Spacer(1, 20))

    # Summary
    elements.append(
        Paragraph(
            f"Subtotal: ₹ {quotation.subtotal}",
            styles["Normal"]
        )
    )

    elements.append(
        Paragraph(
            f"Discount: ₹ {quotation.discount}",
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
            f"Grand Total: ₹ {quotation.grand_total}",
            styles["Heading2"]
        )
    )

    pdf.build(elements)
