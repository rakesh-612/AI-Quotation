# ============================================================
# quotation_ai_service.py
# Handles AI quotation generation.
# ============================================================

import json
import logging
import os
import re

from dotenv import load_dotenv
from langchain_groq import ChatGroq

load_dotenv()
logger = logging.getLogger(__name__)

logger = logging.getLogger(__name__)

# Lazily construct the Groq client (see ai_service.py) so a missing key
# cannot crash the app at import time.
_llm = None


def _get_llm():
    global _llm
    if _llm is None:
        _llm = ChatGroq(model="llama-3.3-70b-versatile", api_key=os.getenv("GROQ_API_KEY"))
    return _llm


class AIQuotationUnavailable(RuntimeError):
    """Raised when the AI matching step itself cannot run (bad/missing key,
    network failure, rate limit, etc.) — distinct from "AI ran fine but
    found 0 products", which just returns an empty list."""
    pass


def extract_products(requirement: str):
    """
    Extract products and quantities from free-text requirement.

    FIX: Groq frequently wraps JSON output in markdown fences or adds
    commentary despite instructions not to. This now strips fences,
    falls back to regex-extracting a [...] block if direct parsing fails,
    validates each item has the required keys, and returns [] on
    unrecoverable JSON failure instead of raising an unhandled
    JSONDecodeError (which previously surfaced to the user as a raw 500).

    FIX 2: the actual LLM call itself was not wrapped in any error
    handling. A missing/invalid GROQ_API_KEY, network blip, or rate limit
    used to raise straight through the router as an unhandled 500 with no
    useful message. Now it raises AIQuotationUnavailable with a clear
    reason, which the router turns into a proper 503.
    """

    if not os.getenv("GROQ_API_KEY"):
        raise AIQuotationUnavailable(
            "AI matching is not configured. Set GROQ_API_KEY in the backend "
            "environment to enable it."
        )

    prompt = f"""
Extract products and quantities.

Return ONLY a JSON array. No markdown, no code fences, no explanation — just the raw JSON array.

Example:

[
  {{
    "product_name": "Steel Rack",
    "quantity": 10
  }}
]

Requirement:

{requirement}
"""

    try:
        response = _get_llm().invoke(prompt)
    except Exception as e:
        logger.exception("Groq call failed during product extraction")
        raise AIQuotationUnavailable(
            "AI matching is temporarily unavailable. Please try again in a "
            "moment, or add items manually below."
        ) from e

    content = response.content.strip()

    if content.startswith("```"):
        content = re.sub(r"^```(?:json)?\s*|\s*```$", "", content, flags=re.MULTILINE).strip()

    try:
        data = json.loads(content)
    except json.JSONDecodeError:
        match = re.search(r"\[.*\]", content, flags=re.DOTALL)
        if not match:
            return []
        try:
            data = json.loads(match.group(0))
        except json.JSONDecodeError:
            return []

    if not isinstance(data, list):
        return []

    cleaned = []
    for item in data:
        if isinstance(item, dict) and "product_name" in item and "quantity" in item:
            cleaned.append({
                "product_name": str(item["product_name"]),
                "quantity": int(item["quantity"]) if str(item["quantity"]).isdigit() else 1,
            })
    return cleaned