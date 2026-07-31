# ============================================================
# mail_service.py
# Handles transactional email delivery using the Brevo (formerly Sendinblue) API.
# Responsible for sending OTP emails and quotation emails.
# ============================================================

# --- Standard library imports ---
import base64
import logging
import os

# --- Third-party imports ---
import sib_api_v3_sdk                        # Official Brevo (Sendinblue) Python SDK for email APIs
from sib_api_v3_sdk.rest import ApiException # Brevo-specific exception for API-level errors

logger = logging.getLogger(__name__)

# Retrieve the Brevo API key from environment variables.
# Must be set in .env as BREVO_API_KEY - never hardcode API keys in source code.
BREVO_API_KEY = os.getenv("BREVO_API_KEY")

# FIX (M-9): this used to fall back to a hardcoded personal Gmail address
# ("raguisdon6121995@gmail.com") committed directly in source and preserved
# in git history. If MAIL_SENDER_EMAIL were unset in any environment, every
# OTP and every customer-facing quotation would go out from that personal
# account - a real privacy leak, and confusing to any customer who received
# a quotation from a stranger. There is now NO default: the address must be
# a sender verified in the deploying account's own Brevo dashboard.
SENDER_NAME = os.getenv("MAIL_SENDER_NAME", "AI Quotation")
SENDER_EMAIL = os.getenv("MAIL_SENDER_EMAIL")  # no default - see above

if not SENDER_EMAIL:
    # A warning rather than a hard crash so the rest of the app (which does
    # not need email) still starts in local/dev without Brevo configured;
    # the two send functions below refuse cleanly when it's missing.
    logger.warning(
        "MAIL_SENDER_EMAIL is not set. Emails will fail to send until this "
        "is configured to a sender address verified in your Brevo dashboard."
    )


def _brevo_api():
    """Build a configured Brevo transactional-email client."""
    configuration = sib_api_v3_sdk.Configuration()
    configuration.api_key["api-key"] = BREVO_API_KEY
    return sib_api_v3_sdk.TransactionalEmailsApi(
        sib_api_v3_sdk.ApiClient(configuration)
    )


def send_otp_email(email: str, otp: str) -> bool:
    """
    Send an OTP verification email via Brevo's transactional email API.

    Returns True on success, False on any error (all errors are caught and
    logged so an email failure degrades to a clean 503 upstream rather than
    an unhandled exception).
    """

    if not SENDER_EMAIL:
        logger.error("Cannot send OTP email - MAIL_SENDER_EMAIL is not configured.")
        return False

    try:
        api = _brevo_api()

        mail = sib_api_v3_sdk.SendSmtpEmail(
            to=[{"email": email}],
            sender={"name": SENDER_NAME, "email": SENDER_EMAIL},
            subject="Your Verification Code",
            html_content=f"""
                <div style="font-family: Arial, sans-serif; max-width: 400px; margin: auto;">
                    <h2>AI Quotation System</h2>
                    <p>Your one-time verification code:</p>
                    <h1 style="letter-spacing: 8px; color: #4f46e5;">{otp}</h1>
                    <p>Expires in <strong>5 minutes</strong>. Do not share this code.</p>
                </div>
            """,
        )

        api.send_transac_email(mail)
        return True

    except ApiException as e:
        logger.error("Brevo API error sending OTP: status=%s reason=%s", e.status, e.reason)
        return False
    except Exception as e:
        logger.error("Unexpected error sending OTP email: %s", e)
        return False


def send_quotation_email(
    customer_email: str,
    quotation_number: str,
    pdf_path: str,
) -> bool:
    """Email a quotation PDF to a customer via Brevo. Returns True/False."""

    if not SENDER_EMAIL:
        logger.error("Cannot send quotation email - MAIL_SENDER_EMAIL is not configured.")
        return False

    try:
        api = _brevo_api()

        with open(pdf_path, "rb") as f:
            pdf_content = f.read()

        mail = sib_api_v3_sdk.SendSmtpEmail(
            to=[{"email": customer_email}],
            sender={"name": SENDER_NAME, "email": SENDER_EMAIL},
            subject=f"Quotation {quotation_number}",
            html_content=f"""
                <div style="font-family: Arial;">
                    <h2>Quotation Attached</h2>
                    <p>Please find attached quotation <strong>{quotation_number}</strong>.</p>
                    <p>Thank you.</p>
                </div>
            """,
            attachment=[
                {
                    "content": base64.b64encode(pdf_content).decode("utf-8"),
                    "name": f"{quotation_number}.pdf",
                }
            ],
        )

        api.send_transac_email(mail)
        return True

    except ApiException as e:
        logger.error("Brevo API error sending quotation: status=%s reason=%s", e.status, e.reason)
        return False
    except Exception as e:
        logger.error("Unexpected error sending quotation email: %s", e)
        return False
