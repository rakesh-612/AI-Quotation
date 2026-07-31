# ============================================================
# otp_service.py
# Utility service for generating secure one-time password (OTP) codes.
# OTPs are 6-digit numeric strings used for passwordless authentication.
# ============================================================

# `secrets` is Python's CSPRNG-backed module, the right tool for OTPs since
# this code *is* the entire authentication factor (there is no password).
import hmac
import secrets


def generate_otp() -> str:
    """
    Generate a cryptographically-random 6-digit numeric OTP, zero-padded so
    leading-zero codes ("048291") are possible.
    """
    return f"{secrets.randbelow(1_000_000):06d}"


def verify_otp_value(stored: str, submitted: str) -> bool:
    """
    Constant-time comparison of a submitted OTP against the stored one.

    FIX (H-5): the verify route used to look the OTP up with a DB-level
    `OTP.otp == submitted` filter, which is a plain string comparison and a
    timing side-channel. Fetching by email and comparing here with
    hmac.compare_digest removes that channel.
    """
    return hmac.compare_digest(str(stored), str(submitted))
