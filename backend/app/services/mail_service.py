# ============================================================
# mail_service.py
# Handles transactional email delivery using the Brevo (formerly Sendinblue) API.
# Responsible for sending OTP verification emails to users during login.
# ============================================================

# --- Standard library imports ---
import os  # Used to read the Brevo API key from environment variables

import base64

# --- Third-party imports ---
import sib_api_v3_sdk                        # Official Brevo (Sendinblue) Python SDK for email APIs
from sib_api_v3_sdk.rest import ApiException # Brevo-specific exception for API-level errors (e.g., invalid key, quota exceeded)

# Retrieve the Brevo API key from environment variables.
# Must be set in .env as BREVO_API_KEY — never hardcode API keys in source code.
# Note: load_dotenv() is expected to have been called at application startup (e.g., in database.py).
BREVO_API_KEY = os.getenv("BREVO_API_KEY")


def send_otp_email(email: str, otp: str) -> bool:
    """
    Sends an OTP verification email to the specified address via Brevo's
    transactional email API.

    Constructs a styled HTML email containing the OTP code and attempts
    delivery through the Brevo SDK. Returns a boolean indicating success
    or failure so the caller can decide how to respond (e.g., raise HTTP 503).

    Args:
        email (str): The recipient's email address to deliver the OTP to.
        otp   (str): The one-time password code to embed in the email body.

    Returns:
        bool: True if the email was sent successfully, False if any error occurred.

    Raises:
        No exceptions are raised — all errors are caught internally and
        logged to stdout, returning False to the caller instead.
    """

    try:
        # Step 1: Initialize the Brevo SDK configuration with the API key.
        # Configuration holds authentication credentials for all API calls.
        configuration = sib_api_v3_sdk.Configuration()
        configuration.api_key["api-key"] = BREVO_API_KEY  # Inject API key into the SDK config

        # Step 2: Instantiate the Transactional Emails API client.
        # ApiClient wraps the configuration and handles HTTP communication.
        # TransactionalEmailsApi exposes methods for sending one-off emails (not campaigns).
        api = sib_api_v3_sdk.TransactionalEmailsApi(
            sib_api_v3_sdk.ApiClient(configuration)  # Pass configured HTTP client to the API wrapper
        )

        # Step 3: Build the email payload using Brevo's SendSmtpEmail model.
        # to        — list of recipient objects; supports multiple recipients if needed.
        # sender    — the "From" display name and verified sender email address.
        # subject   — email subject line shown in the recipient's inbox.
        # html_content — styled HTML body embedding the OTP code dynamically.
        mail = sib_api_v3_sdk.SendSmtpEmail(
            to=[{"email": email}],  # Recipient list (single recipient for OTP use case)

            # Sender identity — the 'email' field must be a verified sender in the Brevo dashboard.
            sender={"name": "AI Quotation", "email": "raguisdon6121995@gmail.com"},

            subject="Your Verification Code",  # Subject line displayed in inbox preview

            # HTML email body — OTP is injected via f-string at send time.
            # Styled for clarity: large OTP display, expiry warning, and no-share reminder.
            html_content=f"""
                <div style="font-family: Arial, sans-serif; max-width: 400px; margin: auto;">
                    <h2>AI Quotation System</h2>
                    <p>Your one-time verification code:</p>
                    <!-- OTP displayed large with letter spacing for readability -->
                    <h1 style="letter-spacing: 8px; color: #4f46e5;">{otp}</h1>
                    <p>Expires in <strong>5 minutes</strong>. Do not share this code.</p>
                </div>
            """
        )

        # Step 4: Dispatch the email via the Brevo API.
        # send_transac_email() makes the HTTP POST request to Brevo's sending endpoint.
        # Raises ApiException if the API returns a non-2xx response.
        api.send_transac_email(mail)

        return True  # Email dispatched successfully — signal success to the caller

    except ApiException as e:
        # Brevo API-level error (e.g., invalid API key, rate limit exceeded, unverified sender).
        # Log the HTTP status code and reason for debugging without exposing to the client.
        print(f"[Brevo error] status={e.status} reason={e.reason}")
        return False  # Signal failure — caller should handle this (e.g., raise HTTP 503)

    except Exception as e:
        # Catch-all for unexpected errors (e.g., network timeout, SDK misconfiguration).
        # Prevents unhandled exceptions from crashing the application.
        print(f"[Mail error] {e}")
        return False  # Signal failure — caller should handle this (e.g., raise HTTP 503)


def send_quotation_email(
    customer_email: str,
    quotation_number: str,
    pdf_path: str
) -> bool:

    try:

        configuration = sib_api_v3_sdk.Configuration()
        configuration.api_key["api-key"] = BREVO_API_KEY

        api = sib_api_v3_sdk.TransactionalEmailsApi(
            sib_api_v3_sdk.ApiClient(configuration)
        )

        with open(pdf_path, "rb") as f:
            pdf_content = f.read()

        mail = sib_api_v3_sdk.SendSmtpEmail(
            to=[{"email": customer_email}],
            sender={
                "name": "AI Quotation",
                "email": "raguisdon6121995@gmail.com"
            },
            subject=f"Quotation {quotation_number}",
            html_content=f"""
                <div style="font-family: Arial;">
                    <h2>Quotation Attached</h2>

                    <p>
                        Please find attached quotation
                        <strong>{quotation_number}</strong>.
                    </p>

                    <p>
                        Thank you.
                    </p>
                </div>
            """,
            attachment=[
                {
                    # "content": pdf_content.hex(),
                    "content": base64.b64encode(pdf_content).decode("utf-8"),
                    "name": f"{quotation_number}.pdf"
                }
            ]
        )

        api.send_transac_email(mail)

        return True

    except Exception as e:
        print("EMAIL ERROR:", str(e))
        return False
    



# ============================================================
# DEPRECATED ALTERNATIVES
# The following implementations were used during development
# and replaced by the Brevo integration above.
# Kept for reference in case of provider migration.
# ============================================================

# ------------------------------------------------------------
# OPTION 2: Resend (https://resend.com)
# Simpler API, useful for development with onboarding@resend.dev
# Limitation: onboarding@resend.dev only sends to the account owner in free tier
# ------------------------------------------------------------

# import os
# import resend
#
# resend.api_key = os.getenv("RESEND_API_KEY")
#
#
# def send_otp_email(email, otp):
#     try:
#         resend.Emails.send({
#             "from": "onboarding@resend.dev",   # Free-tier dev sender (restricted to owner email)
#             "to": email,
#             "subject": "Your Verification Code",
#             "html": f"""
#                 <h2>AI Quotation System</h2>
#                 <p>Your OTP:</p>
#                 <h1>{otp}</h1>
#                 <p>Expires in 5 minutes.</p>
#             """
#         })
#
#     except Exception as e:
#         # Error intentionally suppressed during development
#         print("EMAIL ERROR (ignored in dev):", e)


# ------------------------------------------------------------
# OPTION 3: SendGrid (https://sendgrid.com)
# Enterprise-grade email delivery; requires a verified sender identity
# Limitation: 'from_email' must be verified in the SendGrid dashboard
# ------------------------------------------------------------

# import os
# from sendgrid import SendGridAPIClient
# from sendgrid.helpers.mail import Mail
#
#
# def send_otp_email(email, otp):
#     try:
#         message = Mail(
#             from_email="",      # MUST be a verified sender in SendGrid dashboard before use
#             to_emails=email,
#             subject="Your OTP Code",
#             html_content=f"""
#                 <h2>AI Quotation System</h2>
#                 <p>Your OTP is:</p>
#                 <h1>{otp}</h1>
#                 <p>Valid for 5 minutes</p>
#             """
#         )
#
#         sg = SendGridAPIClient(os.getenv("SENDGRID_API_KEY"))  # Authenticate with SendGrid API key
#         response = sg.send(message)                            # Send the email and capture response
#
#         print("STATUS CODE:", response.status_code)  # Log HTTP status for debugging
#         print("BODY:", response.body)                 # Log response body for debugging
#
#     except Exception as e:
#         print("EMAIL ERROR:", str(e))