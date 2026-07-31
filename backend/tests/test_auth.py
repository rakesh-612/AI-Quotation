"""Auth: token validity, refresh, logout revocation (M-6)."""
from app.services.jwt_service import create_access_token, create_refresh_token


def test_missing_token_rejected(client):
    # No Authorization header at all -> rejected (401/403 depending on
    # the Starlette version; either way, not authenticated).
    assert client.get("/auth/me").status_code in (401, 403)


def test_malformed_token_401(client):
    r = client.get("/auth/me", headers={"Authorization": "Bearer not.a.jwt"})
    assert r.status_code == 401


def test_refresh_token_rejected_as_access(client):
    # A refresh token must not authenticate a normal request.
    rt = create_refresh_token("a@example.com")
    r = client.get("/auth/me", headers={"Authorization": f"Bearer {rt}"})
    assert r.status_code == 401


def test_valid_token_for_deleted_user_401(client, auth_a):
    from app.models.user import User
    from tests.conftest import TestingSessionLocal
    db = TestingSessionLocal()
    db.query(User).filter(User.email == "a@example.com").delete()
    db.commit()
    db.close()
    assert client.get("/auth/me", headers=auth_a).status_code == 401


def test_logout_revokes_token(client, auth_a):
    assert client.get("/auth/me", headers=auth_a).status_code == 200
    assert client.post("/auth/logout", headers=auth_a).status_code == 200
    # M-6: the same token no longer works after logout.
    assert client.get("/auth/me", headers=auth_a).status_code == 401
