# ============================================================
# otp_service.py
# Utility service for generating secure one-time password (OTP) codes.
# OTPs are 6-digit numeric strings used for passwordless authentication.
# ============================================================

# --- Standard library imports ---
# FIX: was using `random`, which is a pseudo-random generator not designed
# for security-sensitive values — its output is statistically predictable
# given enough samples, which matters here because this OTP *is* the
# entire authentication factor (there's no password). `secrets` is
# Python's CSPRNG-backed module, specifically intended for exactly this
# use case (tokens, OTPs, password reset codes, etc.).
import secrets


def generate_otp() -> str:
    """
    Generates a random 6-digit numeric OTP code using a cryptographically
    secure random number generator.

    Returned as a string to preserve type consistency with DB storage
    and request schema validation (VerifyOTPRequest.otp: str).

    Returns:
        str: A 6-digit numeric OTP code as a string (e.g., "048291").
             Leading zeros are preserved (zero-padded to 6 digits), unlike
             the previous randint(100000, 999999) approach which could
             never produce a leading zero — a subtle behavioral difference
             that's actually more correct: real OTPs shouldn't have a
             reduced range that excludes leading-zero codes.

    Example:
        >>> generate_otp()
        "048291"
    """
    return f"{secrets.randbelow(1_000_000):06d}"
