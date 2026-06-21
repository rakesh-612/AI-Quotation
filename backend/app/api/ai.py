# ============================================================
# ai_router.py
# Handles AI endpoints.
# ============================================================

# --- Third-party imports ---
from fastapi import APIRouter, Depends

# --- Internal imports ---
from app.schemas.ai_schema import AIRequest, AIResponse
from app.services.ai_service import ask_ai
from app.services.auth_service import get_current_user
from app.models.user import User

# Initialize router
router = APIRouter(prefix="/ai", tags=["AI"])


# ============================================================
# ROUTE: POST /generate
# PURPOSE: Generate AI response
# ============================================================
@router.post("/generate", response_model=AIResponse)
def generate(data: AIRequest, current_user: User = Depends(get_current_user)):

    result = ask_ai(data.prompt)

    return {
        "response": result
    }
