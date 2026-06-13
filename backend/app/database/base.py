# ============================================================
# base.py
# Defines the SQLAlchemy declarative base used by all ORM models
# ============================================================

# --- Third-party imports ---
from sqlalchemy.orm import declarative_base  # Factory function that creates the Base class for ORM models

# Create the shared Base class that all ORM models will inherit from.
# This Base holds the metadata (table definitions, relationships, constraints)
# and acts as the registry SQLAlchemy uses to map Python classes to DB tables.
# Every model file (e.g., user.py, otp.py) must import and extend this Base.
Base = declarative_base()