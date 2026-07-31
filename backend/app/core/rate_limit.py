# ============================================================
# rate_limit.py
# Shared slowapi Limiter instance.
#
# FIX (H-5, M-13): the OTP endpoints had no rate limiting at all. Since the
# OTP *is* the entire authentication factor (there is no password), that
# meant:
#   - POST /auth/login could be called unlimited times for any address,
#     which is both an inbox-flooding vector aimed at third parties and a
#     direct billing attack on the Brevo quota.
#   - POST /auth/verify-otp could be guessed without limit against a
#     1,000,000-value space inside a 5-minute window, with failed attempts
#     costing the attacker nothing.
#   - POST /ai/generate could be hammered by any authenticated user to
#     drain the Groq budget.
#
# The limiter lives in its own module rather than in main.py so routers can
# import it without creating a circular import (routers are imported *by*
# main.py).
# ============================================================

import os

from slowapi import Limiter
from slowapi.util import get_remote_address

# Rate limits are keyed on client IP. Behind a proxy (Render, Vercel, any
# load balancer) the real client IP arrives in X-Forwarded-For, so prefer
# that when present and fall back to the socket peer otherwise.
def _client_key(request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        # X-Forwarded-For is a comma-separated chain; the left-most entry is
        # the original client.
        return forwarded.split(",")[0].strip()
    return get_remote_address(request)


# Limits can be relaxed/disabled per environment (e.g. switched off in the
# test suite) without touching code.
RATE_LIMITS_ENABLED = os.getenv("RATE_LIMITS_ENABLED", "true").lower() not in (
    "0",
    "false",
    "no",
)

limiter = Limiter(
    key_func=_client_key,
    enabled=RATE_LIMITS_ENABLED,
    # In-memory storage is fine for a single-process deployment. For multiple
    # workers/instances set RATE_LIMIT_STORAGE_URI to a Redis URL so the
    # counters are shared rather than per-process.
    storage_uri=os.getenv("RATE_LIMIT_STORAGE_URI", "memory://"),
)

# How many wrong OTP guesses are allowed before the code is destroyed and the
# user has to request a fresh one.
MAX_OTP_ATTEMPTS = int(os.getenv("MAX_OTP_ATTEMPTS", "5"))
