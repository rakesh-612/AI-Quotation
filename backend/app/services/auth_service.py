# ============================================================
# auth_service.py
# JWT authentication dependency
# ============================================================

import logging
from datetime import datetime, timezone

from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

from jose import JWTError

from sqlalchemy.orm import Session

from app.database.database import get_db
from app.models.user import User
from app.models.revoked_token import RevokedToken
from app.services.jwt_service import decode_token, TOKEN_TYPE_ACCESS

logger = logging.getLogger(__name__)

security = HTTPBearer()


def _unauthorized(detail: str = "Invalid or expired credentials") -> HTTPException:
    """
    A single, uniform 401.

    Distinguishing "bad signature" from "expired" from "user not found" tells
    an attacker things they shouldn't learn from probing, and none of it is
    actionable for a legitimate client beyond "log in again".
    """
    return HTTPException(
        status_code=401,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


def is_revoked(db: Session, jti: str | None) -> bool:
    """Check the denylist for a specific token id."""
    if not jti:
        return False
    return (
        db.query(RevokedToken.id).filter(RevokedToken.jti == jti).first() is not None
    )


def revoke_token(db: Session, jti: str | None, expires_at: datetime | None) -> None:
    """
    Add a token id to the denylist.

    Duplicate revocations (double-click on logout, two tabs) are harmless -
    the unique constraint is caught and ignored.
    """
    if not jti:
        return

    if is_revoked(db, jti):
        return

    db.add(
        RevokedToken(
            jti=jti,
            expires_at=expires_at or datetime.now(timezone.utc),
        )
    )


def prune_revoked_tokens(db: Session) -> None:
    """
    Drop denylist rows whose underlying token has expired anyway.

    Keeps the table from growing without bound; an expired token is rejected
    on `exp` regardless of whether its jti is still listed.
    """
    db.query(RevokedToken).filter(
        RevokedToken.expires_at < datetime.now(timezone.utc)
    ).delete(synchronize_session=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
) -> User:
    """
    Extract the authenticated user from the bearer token.

    Rejects, with a uniform 401:
      - a malformed / tampered / expired token (JWTError from decode)
      - a refresh token presented where an access token is required
      - a token whose jti has been revoked (logout, refresh rotation)
      - a valid token whose user has since been deleted
    """

    token = credentials.credentials

    try:
        payload = decode_token(token)
    except JWTError:
        raise _unauthorized()

    email = payload.get("sub")
    if not email:
        raise _unauthorized()

    # A refresh token must not be accepted as an access token. Tokens minted
    # before this field existed have no `typ`; treat those as access tokens
    # so existing sessions keep working through the deploy.
    token_type = payload.get("typ", TOKEN_TYPE_ACCESS)
    if token_type != TOKEN_TYPE_ACCESS:
        raise _unauthorized()

    if is_revoked(db, payload.get("jti")):
        raise _unauthorized()

    user = db.query(User).filter(User.email == email).first()

    if not user:
        # Same message as every other failure - see _unauthorized above.
        raise _unauthorized()

    return user
