# ============================================================
# ai_service.py
# Handles Groq AI requests.
# ============================================================

# --- Standard library imports ---
import os

# --- Third-party imports ---
from dotenv import load_dotenv
from langchain_groq import ChatGroq

# Load environment variables
load_dotenv()

# Create Groq LLM instance
llm = ChatGroq(model="llama-3.3-70b-versatile", api_key=os.getenv("GROQ_API_KEY"))


# ============================================================
# FUNCTION: ask_ai
# PURPOSE: Send prompt to Groq
# ============================================================
def ask_ai(prompt: str):

    response = llm.invoke(prompt)

    return response.content