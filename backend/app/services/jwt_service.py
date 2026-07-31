# ============================================================
# jwt_service.py
# Handles JWT (JSON Web Token) creation for authenticated users.
#
# FIX (M-6): this used to mint a single token with a 7-day lifetime and a
# payload of {"sub": email, "exp": ...} - no `jti`, no token type, and no
# server-side record of anything. Three consequences:
#
#   1. "Logout" only deleted the client's copy. The token itself stayed
#      valid for up to a week, so anything that captured it beforehand kept
#      working regardless.
#   2. A week is a very long exposure window for a credential that lives in
#      localStorage and is therefore readable by any script on the origin.
#   3. With no `jti` there was nothing to revoke even if you wanted to.
#
# Tokens now carry `jti` (unique id) and `typ` (access | refresh). Access
# tokens are short-lived; a longer-lived refresh token is exchanged for a
# new pair at /auth/refresh, and both can be revoked via the revoked_tokens
# table (see auth_service.py and models/revoked_token.py).
# ============================================================

# --- Standard library imports ---
import os  # Used to read JWT configuration from environment variables
from uuid import uuid4

# --- Third-party imports ---
from jose import jwt  # python-jose library for encoding and decoding JWT tokens
from datetime import datetime, timezone, timedelta  # For building timezone-aware expiry timestamps
from dotenv import load_dotenv  # Loads variables from .env file into os.environ

# Load environment variables from the .env file into os.environ.
load_dotenv()

# Secret key used to sign the JWT - must be kept private and never exposed in source code.
# If compromised, an attacker could forge valid tokens; rotate this key immediately if leaked.
SECRET_KEY = os.getenv("JWT_SECRET_KEY")

# Hashing algorithm used to sign the JWT.
# Read from the same env var in both the signing path (here) and the verify
# path (auth_service.py) so the two can never disagree.
ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")

# Fail fast at import time rather than on the first authenticated request.
if not SECRET_KEY:
    raise RuntimeError(
        "JWT_SECRET_KEY environment variable is not set. The app cannot "
        "issue or verify authentication tokens without it."
    )

# Lifetimes. Defaults chosen so a captured access token is useless within an
# hour, while the user is not forced to re-authenticate for a week of normal
# use. Both are configurable per environment.
ACCESS_TOKEN_MINUTES = int(os.getenv("JWT_ACCESS_TOKEN_MINUTES", "60"))
REFRESH_TOKEN_DAYS = int(os.getenv("JWT_REFRESH_TOKEN_DAYS", "7"))

TOKEN_TYPE_ACCESS = "access"
TOKEN_TYPE_REFRESH = "refresh"


def _create_token(email: str, token_type: str, lifetime: timedelta) -> tuple[str, datetime, str]:
    """
    Build and sign a JWT.

    Returns:
        (token, expiry, jti) - the caller needs the expiry to report
        expires_in to the client, and the jti to revoke the token later.
    """

    expire = datetime.now(timezone.utc) + lifetime
    jti = uuid4().hex

    payload = {
        "sub": email,     # Subject: identifies the authenticated user
        "exp": expire,    # Expiry: python-jose validates this automatically on decode
        "jti": jti,       # Unique token id, so this specific token can be revoked
        "typ": token_type,  # access | refresh - stops a refresh token being used as an access token
    }

    token = jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)
    return token, expire, jti


def create_access_token(email: str) -> str:
    """
    Generate a short-lived signed JWT access token for an authenticated user.

    Kept as a single-value return for backwards compatibility with any
    existing caller; use create_token_pair() when you also need the refresh
    token and expiry metadata.
    """

    token, _expire, _jti = _create_token(
        email, TOKEN_TYPE_ACCESS, timedelta(minutes=ACCESS_TOKEN_MINUTES)
    )
    return token


def create_refresh_token(email: str) -> str:
    """Generate a longer-lived refresh token."""

    token, _expire, _jti = _create_token(
        email, TOKEN_TYPE_REFRESH, timedelta(days=REFRESH_TOKEN_DAYS)
    )
    return token


def create_token_pair(email: str) -> dict:
    """
    Mint a matched access + refresh token pair.

    Returns a dict shaped for TokenResponse (auth_schema.py).
    """

    access_token, access_expiry, _ = _create_token(
        email, TOKEN_TYPE_ACCESS, timedelta(minutes=ACCESS_TOKEN_MINUTES)
    )
    refresh_token, _, _ = _create_token(
        email, TOKEN_TYPE_REFRESH, timedelta(days=REFRESH_TOKEN_DAYS)
    )

    return {
        "token": access_token,
        "refresh_token": refresh_token,
        "expires_in": ACCESS_TOKEN_MINUTES * 60,
        "_access_expiry": access_expiry,
    }


def decode_token(token: str) -> dict:
    """
    Decode and verify a token's signature and expiry.

    Raises jose.JWTError on anything invalid - callers are expected to catch
    it and return a 401.
    """

    return jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
