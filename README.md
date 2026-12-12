# AI Quotation Manager

**An AI-powered quotation system for small manufacturers (MSMEs).** Create, send and track price quotes in minutes instead of hours in Excel — and ask an AI assistant questions about your business data.

---

## Why I built it

Before moving into software, I worked in mechanical engineering and saw how small manufacturers prepare quotes: copy an old Excel sheet, edit prices by hand, calculate GST, export a PDF, attach it to an email. It's slow, and one wrong formula means a wrong price. I built this to turn that into a few clicks, with AI on top.

## Features

- **Customers & products** — product catalogue with HSN codes and GST rates
- **Quotations** — line items, automatic tax and totals, validity dates, status tracking
- **PDF + email** — generate a branded PDF quote and email it to the customer in one click
- **AI quotation drafting** — describe what the customer needs, get a draft quotation
- **AI chat** — ask questions like *"Which customers haven't accepted a quote this month?"*
- **Dashboard & analytics** — revenue trend charts and key numbers
- **Company settings** — your company details and branding on every quote
- **Secure auth** — JWT access/refresh tokens, OTP verification, token revocation, rate limiting
- **Multi-tenant** — each company only sees its own data (covered by tests)

## Tech stack

| Layer | Tools |
| --- | --- |
| Frontend | Next.js 16 (App Router), React 19, Redux Toolkit + Redux-Saga, Tailwind CSS v4, Recharts |
| Backend | FastAPI, SQLAlchemy 2, Alembic migrations, PostgreSQL |
| AI | LangChain, Groq (LLM), FAISS |
| Docs & email | ReportLab (PDFs), Brevo (transactional email) |
| Security | python-jose (JWT), slowapi (rate limiting) |
| Testing | pytest (auth, multi-tenancy, quotation maths, validation) |
| Hosting | Vercel (frontend), Render (backend) |

## Architecture

```
Next.js (Vercel)  ──HTTP/JSON──►  FastAPI (Render)  ──►  PostgreSQL
  Redux-Saga                         │
                                     ├──► Groq LLM via LangChain (AI chat, drafting)
                                     ├──► ReportLab (PDF quotes)
                                     └──► Brevo (email)
```

## Project structure

```
backend/
  app/
    api/        # routers: auth, customers, products, quotations, dashboard, ai, settings
    models/     # SQLAlchemy models
    schemas/    # Pydantic request/response schemas
    services/   # business logic (PDF, email, AI)
    core/       # logging, rate limiting
  migrations/   # Alembic
  tests/        # pytest suite
frontend/
  src/app/
    (public)/     # login, register
    (protected)/  # dashboard, customers, products, quotations, AI chat, settings
    modules/      # feature components
    slices/       # Redux slices + sagas
```

## Run locally

**Backend**
```bash
cd backend
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env            # then fill in your values
alembic upgrade head
uvicorn app.main:app --reload
```
API docs: http://localhost:8000/docs

**Frontend**
```bash
cd frontend
npm install
npm run dev
```
App: http://localhost:3000

### Environment variables (backend)

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET_KEY` | Secret for signing tokens |
| `GROQ_API_KEY` | LLM access |
| `BREVO_API_KEY` | Sending emails |
| `MAIL_SENDER_EMAIL`, `MAIL_SENDER_NAME` | Email "from" details |
| `FRONTEND_URL` | Allowed origin for CORS |

## Run tests
```bash
cd backend
pytest
```

## What I learned / what I'd do next

- Writing tests earlier would have caught bugs I later found in a full audit (e.g. a null total breaking the AI context).
- Agreeing on one naming style (camelCase vs snake_case) between frontend and backend from day one avoids a lot of mapping code.
- **Next:** WhatsApp sharing of quotes, quote-to-invoice conversion, and multi-currency support.
