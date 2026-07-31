# ============================================================
# auth.py
# Authentication routes: Login (Send OTP), Verify OTP, Refresh, Logout, Me.
# ============================================================

import logging
from datetime import datetime, timezone, timedelta

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import JWTError
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database.database import get_db
from app.models.user import User
from app.models.otp import OTP
from app.schemas.auth_schema import (
    LoginRequest,
    VerifyOTPRequest,
    RefreshRequest,
    TokenResponse,
)
from app.services.otp_service import generate_otp, verify_otp_value
from app.services.mail_service import send_otp_email
from app.services.jwt_service import (
    create_token_pair,
    decode_token,
    TOKEN_TYPE_REFRESH,
)
from app.services.auth_service import (
    get_current_user,
    revoke_token,
    is_revoked,
    prune_revoked_tokens,
)
from app.core.rate_limit import limiter, MAX_OTP_ATTEMPTS

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/auth", tags=["Authentication"])

# Bearer extractor reused by the logout route, which needs the raw token to
# revoke it rather than the resolved user.
_security = HTTPBearer()

# Single, uniform failure message for the OTP flow. Distinct "invalid OTP"
# vs "OTP expired" messages tell an attacker whether a live code exists for
# an address; collapsing them closes that (H-5).
_OTP_FAIL_DETAIL = "Invalid or expired code"


# ============================================================
# ROUTE: POST /login  - accept email, generate OTP, email it
# ============================================================
@router.post("/login")
@limiter.limit("3/minute;10/hour")
def login(request: Request, data: LoginRequest, db: Session = Depends(get_db)):
    """
    Initiate OTP-based login.

    FIX (H-5): rate-limited (see the decorator). Without a limit this endpoint
    was both an inbox-flooding vector aimed at any third-party address and a
    direct billing attack on the Brevo quota, since every call sends a real
    email. `request` is required by slowapi to key the limit on client IP.
    """

    # Remove any pre-existing OTP for this email so only one is ever live.
    db.query(OTP).filter(OTP.email == data.email).delete()
    db.commit()

    otp = generate_otp()
    expiry = datetime.now(timezone.utc) + timedelta(minutes=5)

    # Send BEFORE persisting, so we never store an OTP that wasn't delivered.
    if not send_otp_email(data.email, otp):
        raise HTTPException(
            status_code=503,
            detail="Failed to send OTP email. Please try again.",
        )

    db.add(OTP(email=data.email, otp=otp, expires_at=expiry))
    db.commit()

    return {"message": "OTP sent successfully"}


# ============================================================
# ROUTE: POST /verify-otp  - validate OTP, issue token pair
# ============================================================
@router.post("/verify-otp", response_model=TokenResponse)
@limiter.limit("10/minute")
def verify_otp(request: Request, data: VerifyOTPRequest, db: Session = Depends(get_db)):
    """
    Validate an OTP and return an access + refresh token pair.

    FIX (H-5): rate-limited, attempt-capped, and compared in constant time.
    The lookup is now by email only (not email+otp), so a wrong guess still
    finds the row and can be counted; after MAX_OTP_ATTEMPTS misses the code
    is destroyed and the user must request a new one.
    """

    otp_record = db.query(OTP).filter(OTP.email == data.email).first()
    if not otp_record:
        raise HTTPException(status_code=400, detail=_OTP_FAIL_DETAIL)

    # Too many wrong guesses - burn the code and force a fresh request.
    if (otp_record.attempts or 0) >= MAX_OTP_ATTEMPTS:
        db.delete(otp_record)
        db.commit()
        raise HTTPException(
            status_code=429,
            detail="Too many incorrect attempts. Request a new code.",
        )

    # Expiry check (normalise legacy naive timestamps to UTC first).
    expiry_time = otp_record.expires_at
    if expiry_time.tzinfo is None:
        expiry_time = expiry_time.replace(tzinfo=timezone.utc)
    if expiry_time < datetime.now(timezone.utc):
        db.delete(otp_record)
        db.commit()
        raise HTTPException(status_code=400, detail=_OTP_FAIL_DETAIL)

    # Constant-time compare; count the miss.
    if not verify_otp_value(otp_record.otp, data.otp):
        otp_record.attempts = (otp_record.attempts or 0) + 1
        db.commit()
        raise HTTPException(status_code=400, detail=_OTP_FAIL_DETAIL)

    # Correct - consume the code (one-time use).
    db.delete(otp_record)
    db.commit()

    # Find or auto-create the user (passwordless sign-up on first login).
    user = db.query(User).filter(User.email == data.email).first()
    if not user:
        user = User(email=data.email)
        db.add(user)
        db.commit()
        db.refresh(user)

    tokens = create_token_pair(data.email)
    return TokenResponse(
        message="OTP verified successfully",
        token=tokens["token"],
        refresh_token=tokens["refresh_token"],
        expires_in=tokens["expires_in"],
    )


# ============================================================
# ROUTE: POST /refresh  - exchange a refresh token for a new pair
# ============================================================
@router.post("/refresh", response_model=TokenResponse)
@limiter.limit("20/minute")
def refresh(request: Request, data: RefreshRequest, db: Session = Depends(get_db)):
    """
    Exchange a valid, unrevoked refresh token for a fresh access + refresh
    pair, revoking the presented refresh token (rotation).

    FIX (M-6): this is what makes short-lived access tokens usable - the
    client silently refreshes rather than re-running the OTP flow every hour,
    and a stolen refresh token stops working the moment the legitimate client
    next rotates it.
    """

    try:
        payload = decode_token(data.refresh_token)
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid or expired refresh token")

    if payload.get("typ") != TOKEN_TYPE_REFRESH:
        raise HTTPException(status_code=401, detail="Not a refresh token")

    if is_revoked(db, payload.get("jti")):
        raise HTTPException(status_code=401, detail="Refresh token has been revoked")

    email = payload.get("sub")
    if not email or not db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=401, detail="Invalid or expired refresh token")

    # Rotate: revoke the old refresh token, issue a new pair.
    exp = payload.get("exp")
    revoke_token(
        db,
        payload.get("jti"),
        datetime.fromtimestamp(exp, tz=timezone.utc) if exp else None,
    )
    db.commit()

    tokens = create_token_pair(email)
    return TokenResponse(
        message="Token refreshed",
        token=tokens["token"],
        refresh_token=tokens["refresh_token"],
        expires_in=tokens["expires_in"],
    )


# ============================================================
# ROUTE: POST /logout  - revoke the presented access token
# ============================================================
@router.post("/logout")
def logout(
    credentials: HTTPAuthorizationCredentials = Depends(_security),
    db: Session = Depends(get_db),
):
    """
    Revoke the access token used to make this request.

    FIX (M-6): "logout" used to only clear the client's copy, leaving the
    token itself valid until it expired. It's now added to the server-side
    denylist so it stops working immediately. (The refresh token is separate;
    the client discards it, and it will also be rejected once it rotates or
    expires.)
    """

    token = credentials.credentials
    try:
        payload = decode_token(token)
    except JWTError:
        # Already invalid - nothing to revoke, treat as success.
        return {"message": "Logged out"}

    exp = payload.get("exp")
    revoke_token(
        db,
        payload.get("jti"),
        datetime.fromtimestamp(exp, tz=timezone.utc) if exp else None,
    )
    # Opportunistically prune expired denylist rows so the table stays small.
    prune_revoked_tokens(db)
    db.commit()

    return {"message": "Logged out"}


@router.get("/me")
def me(current_user: User = Depends(get_current_user)):
    return {"id": current_user.id, "email": current_user.email}
