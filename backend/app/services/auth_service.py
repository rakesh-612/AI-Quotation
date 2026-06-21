# ============================================================
# auth_service.py
# JWT authentication dependency
# ============================================================

from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

from jose import jwt, JWTError

from sqlalchemy.orm import Session

from app.database.database import get_db

from app.models.user import User

import os


security = HTTPBearer()

SECRET_KEY = os.getenv("JWT_SECRET_KEY")

# FIX: this used to hardcode "HS256" directly, while jwt_service.py (which
# *signs* tokens) reads ALGORITHM from the JWT_ALGORITHM env var with the
# same default. If that env var were ever set to anything other than
# HS256, every token created by jwt_service.py would fail to verify here —
# every single authenticated request would 401, app-wide, for a reason
# that wouldn't be obvious from either file in isolation. Now both files
# read the same env var the same way.
ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")

# FIX: if JWT_SECRET_KEY is missing, jose.jwt.decode(token, None, ...) does
# not reliably raise JWTError — depending on the jose version it can raise
# a bare TypeError instead, which `except JWTError` below does not catch.
# That turned into an unhandled 500 on every single authenticated request
# instead of a clear startup-time error. Failing fast here means a missing
# env var is caught immediately when the app starts, not silently on the
# first real request in production.
if not SECRET_KEY:
    raise RuntimeError(
        "JWT_SECRET_KEY environment variable is not set. The app cannot "
        "issue or verify authentication tokens without it."
    )


def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security), db: Session = Depends(get_db)):
    """
    Extract user from JWT token.
    """

    token = credentials.credentials

    try:

        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])

        email = payload.get("sub")

        if not email:
            raise HTTPException(
                status_code=401,
                detail="Invalid token"
            )

    except JWTError:

        raise HTTPException(
            status_code=401,
            detail="Invalid token"
        )

    user = db.query(User).filter(User.email == email).first()

    if not user:
        raise HTTPException(
            status_code=401,
            detail="User not found"
        )

    return user
