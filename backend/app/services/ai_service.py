# ============================================================
# ai_service.py
# Handles Groq AI requests.
# ============================================================

import os
from dotenv import load_dotenv
from langchain_groq import ChatGroq
from langchain_core.messages import SystemMessage, HumanMessage

load_dotenv()

# Lazily construct the Groq client so a missing/invalid GROQ_API_KEY
# surfaces as a friendly in-chat message (handled in ask_ai) instead of
# crashing the whole app at import time and taking every endpoint down.
_llm = None


def _get_llm():
    global _llm
    if _llm is None:
        api_key = os.getenv("GROQ_API_KEY")
        if not api_key:
            raise RuntimeError("GROQ_API_KEY is not set")
        _llm = ChatGroq(model="llama-3.3-70b-versatile", api_key=api_key)
    return _llm

# ENHANCEMENT (Point 10, enhancement 4/4 — the real fix for the
# hallucination issue flagged in Point 6): this assistant previously had
# zero access to the user's actual customers, quotations, or revenue —
# it only ever saw the raw chat text, so a system prompt could only tell
# it to *admit* it didn't know, not actually answer correctly.
#
# Now the /ai/generate route (ai.py) builds a compact snapshot of the
# current user's real business data — total counts, status breakdown,
# and the most recent quotations — and passes it in here as
# `business_context`. The model is instructed to answer strictly from
# that snapshot rather than inventing numbers, and to say so plainly if
# a question falls outside what the snapshot covers (e.g. asking about a
# quotation from many months ago that's beyond the recent-N window).
#
# This is intentionally a "snapshot in the prompt" approach rather than
# giving the model live tool-calling access to the database — simpler,
# safer (no risk of the model constructing arbitrary queries), and
# sufficient for the kind of questions the chat UI's own suggestion chips
# imply ("summarize this month's quotes", "which customers haven't
# responded"). If usage grows to need deeper historical analysis, the
# next step up would be real tool-calling with scoped, parameterized
# query functions — not raw DB access.
BASE_SYSTEM_PROMPT = (
    "You are a helpful assistant for a quotation management application. "
    "This is an Indian B2B quotation/invoicing tool, so amounts are in "
    "INR (₹) and GST (CGST/SGST) is the relevant tax system — assume that "
    "context unless told otherwise."
)

NO_CONTEXT_SUFFIX = (
    " You do NOT currently have access to the user's business data for "
    "this request. If asked about specific customers, quotations, or "
    "revenue, say plainly that you don't have that data right now rather "
    "than inventing an answer."
)

WITH_CONTEXT_SUFFIX = (
    " Below is a snapshot of the user's CURRENT real business data. "
    "Answer questions about their customers, quotations, and revenue "
    "using ONLY this snapshot — never invent numbers, names, or counts "
    "beyond what's shown. The 'recent quotations' list is capped (see "
    "its own note below); if a question seems to need data outside that "
    "window (e.g. something further back in history), say so plainly "
    "instead of guessing. You can still help freely with things that "
    "don't require their specific records — drafting follow-up messages, "
    "explaining GST concepts, general advice, etc.\n\n"
    "--- BUSINESS DATA SNAPSHOT ---\n{context}\n--- END SNAPSHOT ---"
)


def ask_ai(prompt: str, business_context: str | None = None) -> str:
    """
    Send prompt to Groq, optionally grounded in a real snapshot of the
    user's business data (see ai.py's _build_business_context).

    FIX: wrapped in try/except so a Groq timeout/rate-limit/invalid-key
    failure degrades to a friendly in-chat message instead of an
    unhandled exception that FastAPI turns into a raw 500.
    """
    system_content = BASE_SYSTEM_PROMPT + (
        WITH_CONTEXT_SUFFIX.format(context=business_context)
        if business_context
        else NO_CONTEXT_SUFFIX
    )

    try:
        response = _get_llm().invoke([
            SystemMessage(content=system_content),
            HumanMessage(content=prompt),
        ])
        return response.content
    except Exception as e:
        print(f"[AI error] {e}")
        return "Sorry, I'm having trouble responding right now. Please try again in a moment."
