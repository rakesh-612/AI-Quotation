# ============================================================
# quotation_ai_service.py
# Handles AI quotation generation.
# ============================================================

# --- Third-party imports ---
import json
import os

from dotenv import load_dotenv

from langchain_groq import ChatGroq

# Load environment variables
load_dotenv()

# Groq LLM
llm = ChatGroq(model="llama-3.3-70b-versatile", api_key=os.getenv("GROQ_API_KEY"))


# ============================================================
# FUNCTION: extract_products
# PURPOSE: Extract products and quantities from text
# ============================================================
def extract_products(requirement: str):

    prompt = f"""
Extract products and quantities.

Return ONLY JSON.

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

    response = llm.invoke(prompt)

    return json.loads(response.content)
