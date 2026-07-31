# ============================================================
# revoked_token.py
# ORM model backing JWT revocation ("logout actually logs you out").
#
# FIX (M-6): previously the JWT payload was only {"sub": email, "exp": ...}
# with a 7-day lifetime and no server-side record of any kind. "Logout"
# deleted the client's copy of the token but the token itself stayed valid
# for up to a week - anything that captured it before logout kept working.
#
# Every token now carries a unique `jti` claim. Logging out (or refreshing)
# writes that jti here, and auth_service.get_current_user rejects any token
# whose jti is present. Rows are pruned once they pass their own expiry,
# so the table stays small.
# ============================================================

from datetime import datetime, timezone

from sqlalchemy import Column, Integer, String, DateTime

from app.database.base import Base


class RevokedToken(Base):
    """
    One row per revoked JWT id.

    Columns:
        id         (int)      - Primary key.
        jti        (str)      - The unique token id from the JWT's `jti` claim.
        expires_at (datetime) - The original token's expiry. Once passed, the row
                                is worthless (the token is rejected on `exp` anyway)
                                and can be pruned.
        revoked_at (datetime) - When the revocation happened, for audit/debugging.
    """

    __tablename__ = "revoked_tokens"

    id = Column(Integer, primary_key=True, index=True)

    # unique=True so a double-logout can't create duplicate rows, and the
    # index makes the per-request denylist lookup cheap.
    jti = Column(String, unique=True, nullable=False, index=True)

    expires_at = Column(DateTime(timezone=True), nullable=False, index=True)

    revoked_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
    )
