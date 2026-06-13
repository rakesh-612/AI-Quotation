# ============================================================
# otp_service.py
# Utility service for generating secure one-time password (OTP) codes.
# OTPs are 6-digit numeric strings used for passwordless authentication.
# ============================================================

# --- Standard library imports ---
import random  # Used to generate a random integer within a defined numeric range


def generate_otp() -> str:
    """
    Generates a random 6-digit numeric OTP code.

    The OTP is generated within the range 100000–999999, ensuring
    the result is always exactly 6 digits (no leading zeros possible).
    Returned as a string to preserve type consistency with DB storage
    and request schema validation (VerifyOTPRequest.otp: str).

    Returns:
        str: A 6-digit numeric OTP code as a string (e.g., "482910").

    Example:
        >>> generate_otp()
        "748291"
    """

    # Generate a random integer between 100000 and 999999 (inclusive).
    # Lower bound 100000 — guarantees the result is always exactly 6 digits.
    # Upper bound 999999 — ensures the result never exceeds 6 digits.
    # Cast to str — maintains consistency with OTP model (String column)
    # and VerifyOTPRequest schema (otp: str), avoiding type mismatch errors.
    return str(random.randint(100000, 999999))