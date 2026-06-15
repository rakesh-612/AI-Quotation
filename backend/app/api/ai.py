# ============================================================
# ai_router.py
# Handles AI endpoints.
# ============================================================

# --- Third-party imports ---
from fastapi import APIRouter

# --- Internal imports ---
from app.schemas.ai_schema import AIRequest, AIResponse
from app.services.ai_service import ask_ai

# Initialize router
router = APIRouter(prefix="/ai", tags=["AI"])


# ============================================================
# ROUTE: POST /generate
# PURPOSE: Generate AI response
# ============================================================
@router.post("/generate", response_model=AIResponse)
def generate(data: AIRequest):

    result = ask_ai(data.prompt)

    return {
        "response": result
    }
