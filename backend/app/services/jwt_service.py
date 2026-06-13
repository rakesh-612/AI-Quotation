# ============================================================
# jwt_service.py
# Handles JWT (JSON Web Token) creation for authenticated users.
# Tokens are signed with a secret key and expire after 7 days,
# used to authorize access to protected routes after OTP verification.
# ============================================================

# --- Standard library imports ---
import os  # Used to read JWT configuration from environment variables

# --- Third-party imports ---
from jose import jwt  # python-jose library for encoding and decoding JWT tokens
from datetime import datetime, timezone, timedelta  # For building timezone-aware expiry timestamps
from dotenv import load_dotenv  # Loads variables from .env file into os.environ

# Load environment variables from the .env file into os.environ.
# Must be called before any os.getenv() calls to ensure JWT config values are available.
load_dotenv()

# Secret key used to sign the JWT — must be kept private and never exposed in source code.
# If compromised, an attacker could forge valid tokens; rotate this key immediately if leaked.
SECRET_KEY = os.getenv("JWT_SECRET_KEY")

# Hashing algorithm used to sign the JWT.
# Defaults to "HS256" (HMAC + SHA-256) if not explicitly set in the environment.
# HS256 is a symmetric algorithm — the same secret key is used for both signing and verification.
ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")


def create_access_token(email: str) -> str:
    """
    Generates a signed JWT access token for an authenticated user.

    The token encodes the user's email as the subject claim ('sub')
    and includes an expiry timestamp 7 days from the time of creation.
    The token is signed using SECRET_KEY and ALGORITHM defined above.

    Args:
        email (str): The authenticated user's email address,
                     embedded as the 'sub' (subject) claim in the token payload.

    Returns:
        str: A signed JWT token string the client should store securely
             and include in the Authorization header for protected requests.
             Format: "Bearer <token>"
    """

    # Calculate the token expiry time — 7 days from the current UTC moment.
    # timezone.utc ensures the expiry is timezone-aware and unambiguous across regions.
    expire = datetime.now(timezone.utc) + timedelta(days=7)

    # Build the JWT payload (claims) to be encoded into the token.
    # "sub" (subject) — standard JWT claim identifying the principal (user's email here).
    # "exp" (expiry)  — standard JWT claim; python-jose automatically validates this on decode.
    payload = {
        "sub": email,   # Subject: uniquely identifies the authenticated user
        "exp": expire   # Expiry: token becomes invalid after this UTC timestamp
    }

    # Encode the payload into a signed JWT string.
    # SECRET_KEY signs the token — any tampering with the payload will invalidate the signature.
    # ALGORITHM defines the signing method (e.g., HS256).
    # Returns a compact JWT string: "<header>.<payload>.<signature>"
    return jwt.encode(
        payload,
        SECRET_KEY,
        algorithm=ALGORITHM
    )