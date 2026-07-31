# ============================================================
# ai_schema.py
# Pydantic schemas for AI APIs.
# ============================================================

from typing import Literal

from pydantic import BaseModel, Field

# FIX (M-8): the chat resent the entire flattened transcript on every turn,
# and the backend prepended a full business snapshot on top of it, so turn N
# carried roughly N times the tokens of turn 1. A long conversation
# eventually blew past the model's context limit and the user just saw the
# generic fallback message. The client now caps its history, but the client
# controls that value, so the ceiling is enforced here too.
MAX_PROMPT_CHARS = 12_000
MAX_HISTORY_MESSAGES = 20


class ChatMessage(BaseModel):
    """
    One turn of the conversation.

    FIX (M-8, prompt injection): history used to be flattened into the
    prompt string as "User: ...\\nAssistant: ...", which meant a user could
    type a line beginning with "Assistant:" and forge a turn the model would
    treat as its own prior output. Roles are now structured and mapped to
    real HumanMessage/AIMessage objects, so user text cannot impersonate the
    assistant.
    """

    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=MAX_PROMPT_CHARS)


class AIRequest(BaseModel):

    prompt: str = Field(min_length=1, max_length=MAX_PROMPT_CHARS)

    # Optional structured history. Older clients that only send `prompt`
    # continue to work unchanged.
    history: list[ChatMessage] = Field(default_factory=list, max_length=MAX_HISTORY_MESSAGES)


class AIResponse(BaseModel):

    response: str
