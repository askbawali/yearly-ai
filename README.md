# YEARLY — Your Year, Decoded.

**YEARLY** is an AI-powered Year-in-Review Analyst built with React, TypeScript, Tailwind CSS, FastAPI, Pandas, Recharts, and the official Google GenAI SDK (`google-genai`).

It transforms journals, milestones, calendar exports, and tabular logs into **evidence-backed insights**, **12-month analytical visualisations**, **interactive analyst conversations**, **privacy-protected executive reports**, and a **grounded next-year action plan**.

---

## Evaluator / Demo Login Credentials

To sign in and access all protected workspace features:
- **User ID**: `admin`
- **Password**: `admin`

*(Configurable via `APP_LOGIN_USER` and `APP_LOGIN_PASS` in `backend/.env`.)*

---

## Key Features

- **Structured Multi-Format Ingestion (Pandas)**: Supports `.csv`, `.txt`, `.json`, and `.md` up to 10 MB per file with column detection, date extraction, upload progress, preview tables, and transparent parsing limitation reporting (records are never silently discarded).
- **8 Dedicated Google Gemini Services**:
  1. Year Summary
  2. Achievement Identification
  3. Monthly Pattern Analysis
  4. Turning-Point Detection
  5. Challenges & Blind Spots
  6. Evidence-Backed Q&A Chat (with conversation memory, challenge mode, and regenerate)
  7. Personalized Next-Year Future Planning (5 priorities, measurable goals, 12 monthly milestones, habits, stop-doing list, and progress tracking)
  8. Shareable Year Report Generation
- **Strict Grounding & Traceability**: Every AI insight includes confidence levels, source file names, exact record IDs/row locations, verbatim excerpts or calculations, and explicit evidence limitations.
- **12-Month Visualisations (Recharts)**: Interactive monthly activity and numeric metric charts that clearly distinguish **missing data** from **zero activity**.
- **Privacy Shield**: Mark entire files or individual notes (`[PRIVATE]` or UI toggle) as private so they are strictly excluded before Gemini prompt assembly and PDF/Markdown report generation.
- **Print & PDF Export**: Preview your executive report and export directly via browser Print-to-PDF (`@media print`) or Markdown download.
- **Fictional Sample Demo Mode**: Includes a realistic 12-month fictional dataset (`sample_data/`) so judges and reviewers can explore every workflow immediately.

---

## Project Structure

```text
Prompt_war/
├── backend/
│   ├── app/
│   │   ├── main.py                  # FastAPI routes & error handlers
│   │   ├── config.py                # Env-based settings (backend-only API key)
│   │   ├── models.py                # Pydantic schemas & strict AI JSON models
│   │   ├── storage.py               # Thread-safe workspace state store
│   │   └── services/
│   │       ├── file_processor.py    # Pandas validation, parsing & metrics
│   │       ├── gemini_client.py     # Official google-genai SDK wrapper
│   │       ├── analysis_engine.py   # 8 grounded AI analysis services
│   │       ├── privacy_service.py   # Private file/record exclusion filter
│   │       └── sample_data.py       # Fictional 12-month sample loader
│   ├── tests/
│   │   ├── test_file_processor.py
│   │   ├── test_privacy_and_filtering.py
│   │   └── test_api_e2e.py
│   ├── .env.example
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api/client.ts            # Typed API & XHR upload progress client
│   │   ├── context/YearlyContext.tsx
│   │   ├── components/              # Layout, InsightCard, ErrorBanner, etc.
│   │   ├── pages/                   # 9 routed pages (Landing -> Privacy)
│   │   ├── types/index.ts
│   │   ├── App.tsx
│   │   └── index.css
│   ├── .env.example
│   ├── package.json
│   └── vite.config.ts
├── sample_data/                     # Fictional 2026 demonstration files
│   ├── sample_journal_2026.md
│   ├── sample_milestones_2026.json
│   ├── sample_calendar_activities_2026.csv
│   └── sample_monthly_metrics_2026.csv
├── .gitignore
└── README.md
```

---

## Setup & Installation

### Prerequisites
- Python 3.11+
- Node.js 18+ and npm
- A Google Gemini API key from Google AI Studio (`GEMINI_API_KEY`)

### 1. Backend Setup

```bash
cd backend
python -m venv .venv
```

Activate the virtual environment:
- **Windows PowerShell**: `.\.venv\Scripts\Activate.ps1`
- **macOS / Linux**: `source .venv/bin/activate`

Install dependencies and configure environment variables:
```bash
pip install -r requirements.txt
cp .env.example .env
```

Edit `backend/.env` and set your real key (never commit `.env`):
```env
GEMINI_API_KEY=your_real_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
APP_LOGIN_USER=admin
APP_LOGIN_PASS=admin
```

Run the backend server:
```bash
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend Setup

In a second terminal:
```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173** in your browser.

---

## Running Tests

Run the backend unit and API integration tests:
```bash
cd backend
.\.venv\Scripts\python -m pytest -v
```

Run frontend TypeScript check and production build:
```bash
cd frontend
npm run build
```

---

## Security & Privacy Notes

- `GEMINI_API_KEY` is read exclusively by the Python FastAPI backend (`backend/app/config.py`) and is never bundled into the Vite frontend.
- `.env`, `.venv/`, `node_modules/`, `backend/data/`, and `frontend/dist/` are excluded via `.gitignore`.
- All sample records in `sample_data/` are clearly labeled as **fictional demonstration data**.
