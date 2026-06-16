# ============================================================
# auth_router.py
# Handles authentication routes: Login (Send OTP) & Verify OTP
# ============================================================

# --- Third-party imports ---
from fastapi import APIRouter, Depends, HTTPException  # FastAPI routing and dependency injection
from sqlalchemy.orm import Session                     # SQLAlchemy session type for DB operations
from datetime import datetime, timezone, timedelta     # For OTP expiry time calculation

# --- Internal module imports ---
from app.database.database import get_db               # DB session factory (used as dependency)
from app.models.user import User                       # ORM model representing the users table
from app.models.otp import OTP                         # ORM model representing the otps table
from app.schemas.auth_schema import LoginRequest, VerifyOTPRequest  # Pydantic request schemas
from app.services.otp_service import generate_otp      # Utility to generate a random OTP code
from app.services.mail_service import send_otp_email   # Utility to send OTP via email
from app.services.jwt_service import create_access_token  # Utility to create a signed JWT token

from app.services.auth_service import get_current_user
from app.models.user import User
from fastapi import Depends

# Initialize the API router; this will be mounted in the main app (e.g., app.include_router)
router = APIRouter(prefix="/auth", tags=["Authentication"])


# ============================================================
# ROUTE: POST /login
# PURPOSE: Accepts user email, generates OTP, emails it to user
# ============================================================
@router.post("/login")
def login(data: LoginRequest, db: Session = Depends(get_db)):
    """
    Login endpoint — initiates OTP-based authentication.

    Steps:
        1. Delete any existing unused OTPs for this email (avoid duplicates).
        2. Generate a fresh OTP and calculate its 5-minute expiry window.
        3. Attempt to send the OTP via email BEFORE persisting to DB.
           (Avoids saving an OTP that was never delivered.)
        4. If email sends successfully, persist the OTP record to the database.

    Args:
        data (LoginRequest): Request body containing the user's email address.
        db (Session): SQLAlchemy database session, injected by FastAPI.

    Returns:
        dict: Success message confirming OTP was sent.

    Raises:
        HTTPException 503: If the email service fails to deliver the OTP.
    """

    # Step 1: Remove any pre-existing OTP records for this email
    # Prevents multiple active OTPs from existing simultaneously for the same user
    db.query(OTP).filter(OTP.email == data.email).delete()
    db.commit()  # Commit the deletion immediately before creating a new OTP

    # Step 2: Generate a new OTP code and set expiry to 5 minutes from now (UTC)
    otp = generate_otp()                                          # e.g., "483921"
    expiry = datetime.now(timezone.utc) + timedelta(minutes=5)   # Timezone-aware expiry timestamp

    # Step 3: Attempt to send OTP to the provided email address BEFORE saving to DB
    # This ensures we don't persist an OTP that was never actually delivered
    sent = send_otp_email(data.email, otp)  # Returns True on success, False on failure
    if not sent:
        # Email delivery failed — raise a 503 Service Unavailable error
        raise HTTPException(
            status_code=503,
            detail="Failed to send OTP email. Please try again."
        )

    # Step 4: Email sent successfully — now persist the OTP record to the database
    db_otp = OTP(email=data.email, otp=otp, expires_at=expiry)  # Build the OTP model instance
    db.add(db_otp)    # Stage the new OTP record for insertion
    db.commit()       # Commit the insert to the database

    return {"message": "OTP sent successfully"}


# ============================================================
# ROUTE: POST /verify-otp
# PURPOSE: Validates submitted OTP; issues JWT token on success
# ============================================================
@router.post("/verify-otp")
def verify_otp(data: VerifyOTPRequest, db: Session = Depends(get_db)):
    """
    OTP verification endpoint — validates OTP and returns a JWT access token.

    Steps:
        1. Look up a matching OTP record by email + OTP code.
        2. Raise 400 if no matching record is found (invalid OTP).
        3. Normalize expiry timestamp to UTC if timezone info is missing.
        4. Check if OTP has expired; delete it and raise 400 if so.
        5. Delete the consumed OTP (one-time use enforcement).
        6. Find or auto-create the user record for this email.
        7. Generate and return a signed JWT access token.

    Args:
        data (VerifyOTPRequest): Request body with user's email and submitted OTP.
        db (Session): SQLAlchemy database session, injected by FastAPI.

    Returns:
        dict: Success message and the generated JWT access token.

    Raises:
        HTTPException 400: If the OTP is invalid or has expired.
    """

    # Step 1: Query the OTP table for a record matching both email and OTP code
    otp_record = db.query(OTP).filter(
        OTP.email == data.email,   # Match the user's email
        OTP.otp == data.otp        # Match the submitted OTP value
    ).first()  # Returns the first match, or None if not found

    # Step 2: No matching record means the OTP is wrong or was never issued
    if not otp_record:
        raise HTTPException(
            status_code=400,
            detail="Invalid OTP"  # Generic message to avoid leaking info
        )

    # Step 3: Extract expiry time and normalize timezone info
    expiry_time = otp_record.expires_at  # Retrieve stored expiry timestamp

    # Some legacy DB records may lack timezone info (naive datetime)
    # Replace tzinfo with UTC to make it timezone-aware before comparison
    if expiry_time.tzinfo is None:
        expiry_time = expiry_time.replace(tzinfo=timezone.utc)  # Treat naive datetime as UTC

    # Step 4: Check if the OTP has passed its 5-minute expiry window
    if expiry_time < datetime.now(timezone.utc):  # Compare against current UTC time
        # OTP is expired — clean it up from the DB before rejecting the request
        db.delete(otp_record)  # Remove the stale OTP record
        db.commit()            # Persist the deletion

        raise HTTPException(
            status_code=400,
            detail="OTP expired"  # Inform the client the OTP window has passed
        )

    # Step 5: OTP is valid and not expired — delete it to enforce one-time use
    db.delete(otp_record)  # Remove the consumed OTP so it can't be reused
    db.commit()            # Persist the deletion

    # Step 6: Look up the user associated with this email address
    user = db.query(User).filter(
        User.email == data.email
    ).first()  # Returns the User object, or None if this is a new user

    # Auto-register: if no user exists for this email, create one now
    # This supports a "passwordless sign-up on first login" flow
    if not user:
        user = User(email=data.email)  # Create a new User instance with just the email
        db.add(user)      # Stage the new user for insertion
        db.commit()       # Persist the new user record
        db.refresh(user)  # Reload the user from DB to populate server-generated fields (e.g., id)

    # Step 7: Generate a signed JWT access token for the authenticated user
    # The token encodes the user's email as the identity claim
    token = create_access_token(data.email)  # Returns a signed JWT string

    # Return success response with the token for the client to store and use
    return {
        "message": "OTP verified successfully",
        "token": token  # Client should include this in Authorization header for protected routes
    }


@router.get("/me")
def me(current_user: User = Depends(get_current_user)):
    return {
        "id": current_user.id,
        "email": current_user.email
    }