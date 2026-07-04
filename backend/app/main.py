# ============================================================
# main.py
# Application entry point for the AI Quotation FastAPI backend.
# Initializes the app, configures CORS, creates DB tables,
# and registers all API routers.
# ============================================================

# --- Standard library imports ---
import os  # Used to read environment variables (e.g., FRONTEND_URL)

# --- Third-party imports ---
from dotenv import load_dotenv                        # Loads .env file variables into os.environ
from fastapi import FastAPI                           # Core FastAPI application class
from fastapi.middleware.cors import CORSMiddleware    # Middleware to handle Cross-Origin Resource Sharing

# --- Internal imports ---
from app.database.base import Base                   # Declarative base holding all ORM model metadata
from app.database.database import engine             # SQLAlchemy engine connected to the database
from app.api.auth import router as auth_router       # Authentication router (login, verify-otp endpoints)

from app.models.customer import Customer
from app.api.customer import router as customer_router
from app.api.product import router as product_router
from app.api.quotation import router as quotation_router
from app.api.dashboard import router as dashboard_router
from app.api.ai import router as ai_router
from app.api.ai_quotation import router as ai_quotation_router
from app.api.settings_router import router as settings_router

# Load environment variables from the .env file into os.environ.
# Called at the very top to ensure all os.getenv() calls throughout
# the app (including imports above) resolve correctly at startup.
load_dotenv()

# Initialize the FastAPI application instance.
# This is the central object that wires together routes, middleware, and dependencies.
app = FastAPI()

# Auto-create all database tables defined across ORM models (User, OTP, etc.)
# on application startup if they don't already exist.
# bind=engine — uses the configured database engine to run the CREATE TABLE statements.
# Safe to call on every startup — SQLAlchemy skips tables that already exist (no data loss).
Base.metadata.create_all(bind=engine)

# Retrieve the frontend origin URL from environment variables.
# Used to restrict CORS to only the known frontend application.
# Defaults to "http://localhost:3000" for local development if not set in .env.
# Comma-separated list so extra origins (e.g. a custom production domain)
# can be added on the host without code changes:
#   FRONTEND_URL=https://app.example.com,https://staging.example.com
FRONTEND_URLS = [
    o.strip()
    for o in os.getenv("FRONTEND_URL", "http://localhost:3000").split(",")
    if o.strip()
]

# Register CORS (Cross-Origin Resource Sharing) middleware.
# Required to allow the frontend (running on a different origin) to make
# API requests to this backend without being blocked by the browser.
app.add_middleware(
    CORSMiddleware,

    # allow_origins — restricts which frontend origins can access the API.
    # Only the configured FRONTEND_URL is permitted (not a wildcard "*"),
    # which is safer for production deployments.
    # allow_origins=[FRONTEND_URL],
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        *FRONTEND_URLS,
    ],

    allow_origin_regex=r"https://.*\.vercel\.app",

    # allow_credentials=True — permits cookies and Authorization headers
    # to be included in cross-origin requests (required for JWT auth headers).
    allow_credentials=True,

    # allow_methods=["*"] — permits all HTTP methods (GET, POST, PUT, DELETE, etc.)
    # Simplifies configuration; can be restricted to specific methods if needed.
    allow_methods=["*"],

    # allow_headers=["*"] — permits all request headers from the frontend.
    # Ensures Authorization, Content-Type, and custom headers are not blocked.
    allow_headers=["*"],
)

# Register the authentication router with the application.
# Mounts all routes defined in app/api/auth.py (e.g., /login, /verify-otp)
# directly under the root path with no additional prefix.
app.include_router(auth_router)


app.include_router(customer_router)

app.include_router(product_router)

app.include_router(quotation_router)

app.include_router(dashboard_router)

app.include_router(ai_router)

app.include_router(ai_quotation_router)

app.include_router(settings_router)

# ============================================================
# ROUTE: GET /
# PURPOSE: Health check endpoint to confirm the API is running
# ============================================================
@app.get("/")
def root():
    """
    Root health check endpoint.

    Returns a simple status message confirming the API server
    is online and reachable. Useful for deployment health checks,
    load balancer probes, and quick manual verification.

    Returns:
        dict: A static message indicating the API is running.
    """

    # Return a static response — no DB or business logic involved.
    # Acts as a lightweight ping to confirm the server is alive.
    return {
        "message": "AI Quotation API Running"
    }