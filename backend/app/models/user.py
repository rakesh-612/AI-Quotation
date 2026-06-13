# ============================================================
# user.py
# ORM model representing the 'users' table in the database.
# Each row stores a registered user identified uniquely by email,
# along with the timestamp of when their account was first created.
# ============================================================

# --- Third-party imports ---
from sqlalchemy import Column, Integer, String, DateTime  # SQLAlchemy column types for table definition

# --- Standard library imports ---
from datetime import datetime, timezone  # Used to generate timezone-aware UTC timestamps

# --- Internal imports ---
from app.database.base import Base  # Shared declarative base all models must inherit from


class User(Base):
    """
    ORM model for the 'users' database table.

    Represents an application user, identified uniquely by their email address.
    Users are auto-created on their first successful OTP verification (passwordless flow).

    Columns:
        id         (int)      — Auto-incrementing primary key with a DB index for fast lookups.
        email      (str)      — Unique, non-null email address that identifies the user.
        created_at (datetime) — UTC timestamp automatically set when the user record is first created.
    """

    # Maps this Python class to the 'users' table in the database
    __tablename__ = "users"

    # Primary key — auto-incremented unique identifier for each user.
    # index=True creates a DB index on this column for faster query lookups by ID.
    id = Column(Integer, primary_key=True, index=True)

    # User's email address — serves as the human-readable unique identifier.
    # unique=True  — enforces that no two users can share the same email at the DB level.
    # nullable=False — ensures every user record must have an email (cannot be empty).
    email = Column(String, unique=True, nullable=False)

    # Timestamp recording when the user account was created.
    # timezone=True   — stores the datetime with UTC timezone awareness.
    # default=lambda  — uses a callable (not a fixed value) so the current UTC time
    #                   is evaluated fresh at insert time, not at class definition time.
    #                   datetime.now(timezone.utc) guarantees a timezone-aware UTC timestamp.
    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc)  # Evaluated at row insertion, not at import time
    )