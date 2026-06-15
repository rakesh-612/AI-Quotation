# ============================================================
# ai_schema.py
# Pydantic schemas for AI APIs.
# ============================================================

from pydantic import BaseModel


class AIRequest(BaseModel):

    prompt: str


class AIResponse(BaseModel):

    response: str