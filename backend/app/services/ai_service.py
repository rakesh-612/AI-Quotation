# ============================================================
# ai_service.py
# Handles Groq AI requests.
# ============================================================

import os
from dotenv import load_dotenv
from langchain_groq import ChatGroq
from langchain_core.messages import SystemMessage, HumanMessage

load_dotenv()

llm = ChatGroq(model="llama-3.3-70b-versatile", api_key=os.getenv("GROQ_API_KEY"))

# ENHANCEMENT: this assistant has zero access to the user's actual
# customers, quotations, or revenue data — it only ever receives whatever
# raw text the frontend sends as `prompt` (see AiSaga.js, which just
# flattens chat history into a string). But AiChat.js's suggestion chips
# ask things like "Summarize this month's quotes" and "Which customers
# haven't responded?" — questions that sound like they require real data.
# Without this system prompt, the model would likely answer those
# confidently with invented numbers instead of saying it can't see that
# data. This doesn't fix the underlying gap (the AI still can't actually
# query quotations/customers — that would require a much larger feature:
# passing real data into the prompt, or giving the model tool-calling
# access to the database), but it stops confident hallucination in the
# meantime.
SYSTEM_PROMPT = (
    "You are a helpful assistant for a quotation management application. "
    "You do NOT have access to the user's actual customers, products, "
    "quotations, or revenue data — you only see the text of this "
    "conversation. If asked about specific business data (e.g. 'summarize "
    "this month's quotes', 'which customers haven't responded'), say "
    "plainly that you don't have access to their live data and suggest "
    "they check the Dashboard or Quotations page instead of inventing an "
    "answer. You can still help with general advice, drafting follow-up "
    "messages, explaining GST/quotation concepts, and similar tasks that "
    "don't require their specific records."
)


def ask_ai(prompt: str) -> str:
    """
    Send prompt to Groq.

    FIX: wrapped in try/except so a Groq timeout/rate-limit/invalid-key
    failure degrades to a friendly in-chat message instead of an
    unhandled exception that FastAPI turns into a raw 500.
    """
    try:
        response = llm.invoke([
            SystemMessage(content=SYSTEM_PROMPT),
            HumanMessage(content=prompt),
        ])
        return response.content
    except Exception as e:
        print(f"[AI error] {e}")
        return "Sorry, I'm having trouble responding right now. Please try again in a moment."
