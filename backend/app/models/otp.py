# ============================================================
# otp.py
# ORM model representing the 'otps' table in the database.
# Each row stores a one-time password issued to a user's email,
# along with its expiry timestamp for time-limited validation.
# ============================================================

# --- Third-party imports ---
from sqlalchemy import Column, Integer, String, DateTime  # SQLAlchemy column types for table definition
from app.database.base import Base                        # Shared declarative base all models inherit from


class OTP(Base):
    """
    ORM model for the 'otps' database table.

    Stores temporary OTP codes tied to an email address.
    Records are created on login and deleted after use or expiry.

    Columns:
        id         (int)      - Auto-incrementing primary key, uniquely identifies each OTP record.
        email      (str)      - The recipient's email address the OTP was issued to.
        otp        (str)      - The generated one-time password code (e.g., "483921").
        expires_at (datetime) - UTC timestamp after which the OTP is considered expired.
        attempts   (int)      - How many incorrect verification attempts have been made
                                against this code. FIX (H-5): a 6-digit OTP is the entire
                                authentication factor here (there is no password), so an
                                unbounded number of guesses against a 1,000,000-value space
                                is a real brute-force path. The verify route now increments
                                this on every miss and destroys the code once the cap is hit.
    """

    # Maps this Python class to the 'otps' table in the database
    __tablename__ = "otps"

    # Primary key - auto-incremented unique identifier for each OTP record
    id = Column(Integer, primary_key=True)

    # Email address the OTP was sent to.
    # nullable=False ensures every OTP record must be associated with an email.
    # index=True because every read/delete on this table filters by email.
    email = Column(String, nullable=False, index=True)

    # The actual OTP code (stored as a string to preserve leading zeros if any).
    # nullable=False ensures the code is always present in every record.
    otp = Column(String, nullable=False)

    # Expiry timestamp for the OTP, stored with timezone awareness (UTC).
    # timezone=True ensures the datetime is stored and retrieved with UTC offset.
    # nullable=False ensures every OTP has a defined expiry window (no open-ended OTPs).
    expires_at = Column(DateTime(timezone=True), nullable=False)

    # Incorrect-attempt counter. Defaults applied both in Python (default=)
    # and at the DB level (server_default=) so rows inserted by a migration
    # or by raw SQL are never NULL.
    attempts = Column(Integer, nullable=False, default=0, server_default="0")
