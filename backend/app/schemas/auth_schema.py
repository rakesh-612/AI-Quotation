# ============================================================
# auth_schema.py
# Pydantic request schemas for authentication-related endpoints.
# These models validate and deserialize incoming JSON request bodies
# for the login and OTP verification routes.
# ============================================================

# --- Third-party imports ---
from pydantic import BaseModel, EmailStr, Field
# BaseModel - base class for all Pydantic schemas; enables automatic validation and serialization
# EmailStr - a Pydantic-provided string type that validates proper email format (e.g., user@example.com)


class LoginRequest(BaseModel):
    """
    Request schema for the POST /login endpoint.

    Validates the incoming JSON body when a user initiates login.
    Pydantic automatically rejects requests with a missing or
    malformed email before the route handler is ever called.

    Fields:
        email (EmailStr) - The user's email address.
                           Validated to be a properly formatted email string.
    """

    # User's email address - validated as a proper email format by Pydantic.
    # EmailStr rejects values like "notanemail" or "" before reaching the route handler.
    email: EmailStr


class VerifyOTPRequest(BaseModel):
    """
    Request schema for the POST /verify-otp endpoint.

    Validates the incoming JSON body when a user submits their OTP code.
    Both fields are required - Pydantic will return a 422 Unprocessable
    Entity automatically if either is missing or invalid.

    Fields:
        email (EmailStr) - The user's email address, must match the one the OTP was sent to.
        otp   (str)      - The one-time password code submitted by the user (e.g., "483921").
                           Stored as str to safely handle codes with leading zeros.
    """

    # User's email address - must match the email the OTP was originally sent to.
    email: EmailStr

    # The OTP code submitted by the user for verification.
    # Typed as str (not int) to safely preserve leading zeros (e.g., "048321" stays intact).
    # Length is pinned to exactly 6 digits so a malformed submission is
    # rejected by validation rather than burning one of the (now limited)
    # verification attempts - see H-5.
    otp: str = Field(min_length=6, max_length=6, pattern=r"^\d{6}$")


class RefreshRequest(BaseModel):
    """
    Request schema for POST /auth/refresh.

    FIX (M-6): access tokens used to last 7 days with no way to revoke them.
    They are now short-lived and paired with a longer-lived refresh token, so
    a captured access token stops working in minutes rather than a week.
    """

    refresh_token: str


class TokenResponse(BaseModel):
    """Issued on successful OTP verification and on refresh."""

    message: str
    token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int  # seconds until the access token expires
