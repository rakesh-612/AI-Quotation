# ============================================================
# database.py
# Configures the SQLAlchemy database engine, session factory,
# and provides a FastAPI-compatible DB session dependency.
# ============================================================

# --- Standard library imports ---
import os  # Used to read environment variables at runtime

# --- Third-party imports ---
from dotenv import load_dotenv          # Loads variables from a .env file into os.environ
from sqlalchemy import create_engine    # Creates the database engine (manages DB connections)
from sqlalchemy.orm import sessionmaker # Factory that produces individual database sessions

# Load environment variables from the .env file into os.environ.
# Must be called before any os.getenv() calls to ensure variables are available.
load_dotenv()

# Retrieve the database connection URL from environment variables.
# Expected format: "postgresql://user:password@host:port/dbname"
# Keeping this in .env prevents hardcoding credentials in source code.
DATABASE_URL = os.getenv("DATABASE_URL")

# Create the SQLAlchemy engine using the connection URL.
# The engine manages the connection pool and is the entry point for all DB communication.
# It is shared across the entire application lifetime (created once at startup).
engine = create_engine(DATABASE_URL)

# Create a session factory bound to the engine.
# Each call to SessionLocal() produces a new, independent database session.
#   autocommit=False — transactions must be committed explicitly (safer, avoids partial writes)
#   autoflush=False  — prevents SQLAlchemy from auto-syncing changes before every query
#   bind=engine      — ties every session produced by this factory to our database engine
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db():
    """
    FastAPI dependency that provides a database session per request.

    Yields a SQLAlchemy session at the start of each request and guarantees
    it is closed after the request completes — whether it succeeded or failed.

    Usage (in any route):
        db: Session = Depends(get_db)

    Yields:
        db (Session): An active SQLAlchemy database session.
    """

    # Open a new database session for the duration of this request
    db = SessionLocal()

    try:
        # Yield the session to the route handler
        # Execution pauses here until the request finishes
        yield db

    finally:
        # Always close the session after the request completes.
        # This returns the connection back to the pool and prevents connection leaks,
        # regardless of whether the request succeeded or raised an exception.
        db.close()