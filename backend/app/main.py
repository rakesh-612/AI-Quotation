# ============================================================
# main.py
# Application entry point for the AI Quotation FastAPI backend.
# ============================================================

import os

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi.errors import RateLimitExceeded
from slowapi import _rate_limit_exceeded_handler

# Import Base and every model module so that Base.metadata is fully populated
# (needed for Alembic autogenerate, and for create_all in local/dev).
from app.database.base import Base
from app.database.database import engine

from app.models.user import User
from app.models.otp import OTP
from app.models.customer import Customer
from app.models.product import Product
from app.models.quotation import Quotation
from app.models.quotation_item import QuotationItem
from app.models.company_settings_model import CompanySettings
from app.models.revoked_token import RevokedToken

from app.api.auth import router as auth_router
from app.api.customer import router as customer_router
from app.api.product import router as product_router
from app.api.quotation import router as quotation_router
from app.api.dashboard import router as dashboard_router
from app.api.ai import router as ai_router
from app.api.ai_quotation import router as ai_quotation_router
from app.api.settings_router import router as settings_router

from app.core.logging_config import configure_logging
from app.core.rate_limit import limiter

load_dotenv()
configure_logging()

app = FastAPI(title="AI Quotation API")

# --- Rate limiting (H-5, M-13) ---
# Register the shared limiter and its 429 handler. Routes opt in per-endpoint
# via @limiter.limit(...) - see auth.py, ai.py, ai_quotation.py.
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# --- Schema management ---
# FIX (C-2): Base.metadata.create_all() only ever CREATEs missing tables; it
# never ALTERs, so newly-added columns (hsn_code, gst_rate, valid_until,
# gstin, state, otps.attempts, ...) would simply not exist on an already-
# deployed database, and every SELECT naming them would raise UndefinedColumn
# - i.e. essentially the whole app would 500. Migrations are now owned by
# Alembic (`alembic upgrade head` as a release command). create_all is only
# run when explicitly opted in for local/dev convenience via
# CREATE_TABLES_ON_STARTUP=true, and is never the mechanism in production.
if os.getenv("CREATE_TABLES_ON_STARTUP", "false").lower() in ("1", "true", "yes"):
    Base.metadata.create_all(bind=engine)

# --- CORS ---
# FIX (M-7): the old config accepted ANY *.vercel.app origin with
# credentials via a broad regex. Anyone can deploy to vercel.app in a minute,
# making that page a permitted, credentialed origin against production - a
# live account-takeover path once tokens move to cookies. Origins are now an
# explicit allow-list from FRONTEND_URL, with an OPTIONAL, tightly-scoped
# preview regex only if you deliberately set FRONTEND_URL_REGEX. Methods and
# headers are pinned to the actual set rather than "*".
FRONTEND_URLS = [
    o.strip()
    for o in os.getenv("FRONTEND_URL", "http://localhost:3000").split(",")
    if o.strip()
]
# FRONTEND_URL_REGEX = os.getenv("FRONTEND_URL_REGEX")  # e.g. r"https://myapp-[a-z0-9]+-team\.vercel\.app"

cors_kwargs = dict(
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000", *FRONTEND_URLS],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)
# if FRONTEND_URL_REGEX:
#     cors_kwargs["allow_origin_regex"] = FRONTEND_URL_REGEX

app.add_middleware(CORSMiddleware, **cors_kwargs)

# --- Routers ---
app.include_router(auth_router)
app.include_router(customer_router)
app.include_router(product_router)
app.include_router(quotation_router)
app.include_router(dashboard_router)
app.include_router(ai_router)
app.include_router(ai_quotation_router)
app.include_router(settings_router)


@app.get("/")
def root():
    return {"message": "AI Quotation API Running"}
