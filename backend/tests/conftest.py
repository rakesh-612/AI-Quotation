"""
Shared pytest fixtures.

Spins up the app against a throwaway SQLite database (schema created via the
models, same metadata Alembic targets), disables rate limits so the suite
isn't throttled, and provides an authenticated TestClient plus helpers to
create a second, isolated tenant for the multi-tenancy tests.
"""
import os

os.environ.setdefault("JWT_SECRET_KEY", "test-secret-key")
os.environ.setdefault("JWT_ACCESS_TOKEN_MINUTES", "60")
os.environ.setdefault("RATE_LIMITS_ENABLED", "false")  # don't throttle the suite
os.environ.setdefault("DATABASE_URL", "sqlite:///:memory:")

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from fastapi.testclient import TestClient

from app.database.base import Base
from app.database import database as db_module

# One shared in-memory engine for the whole test session.
engine = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Point the app's get_db at the test engine, and import every model so
# create_all builds the full schema.
import app.models.user  # noqa: F401
import app.models.otp  # noqa: F401
import app.models.customer  # noqa: F401
import app.models.product  # noqa: F401
import app.models.quotation  # noqa: F401
import app.models.quotation_item  # noqa: F401
import app.models.company_settings_model  # noqa: F401
import app.models.revoked_token  # noqa: F401

from app.main import app
from app.database.database import get_db


def _override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = _override_get_db


@pytest.fixture(autouse=True)
def _fresh_schema():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)


@pytest.fixture
def client():
    return TestClient(app)


def _make_user(client, email):
    """Create a user by issuing a token directly (bypasses the email step)."""
    from app.services.jwt_service import create_access_token
    from app.models.user import User

    db = TestingSessionLocal()
    try:
        if not db.query(User).filter(User.email == email).first():
            db.add(User(email=email))
            db.commit()
    finally:
        db.close()
    token = create_access_token(email)
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def auth_a(client):
    return _make_user(client, "a@example.com")


@pytest.fixture
def auth_b(client):
    return _make_user(client, "b@example.com")
