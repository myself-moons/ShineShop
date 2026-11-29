# ShineShop — AI-Powered Inventory & Hyperlocal Promo Assistant

Turn daily shop stock into instant stock alerts and ready-to-share neighborhood deals.

**Live App:** https://shineshop-696100727720.asia-southeast1.run.app/  
Built for **PromptWars x Techvanza** (single-day hackathon).

---

## 1. How This Solves the Problem Statement

Independent local businesses—such as neighborhood grocery stores, bakeries, pharmacies, and boutiques—face heavy competition from quick-commerce apps. Most shop owners still track stock on paper or basic spreadsheets, which leads to three everyday problems:
1. **Avoidable Dead Stock & Missed Expiry Dates:** Items sit unnoticed until they expire or tie up cash.
2. **Unexpected Stockouts:** Fast-moving essentials run out before the owner notices.
3. **No Time or Tools for Marketing:** Small merchants rarely have the time or copywriting help to turn excess or near-expiry items into quick local sales on WhatsApp or in-store displays.

**How ShineShop helps in seconds:**
- **Smart Stock Triage (Deterministic Rules):** Automatically sorts every item into `URGENT_CLEARANCE` (20%–40% off), `DEAD_STOCK` (25%–35% off), `RESTOCK_ALERT`, or `HEALTHY` with clear action steps.
- **Ready-to-Share Local Promos (Google Gemini):** Writes a friendly WhatsApp broadcast message, a short in-store chalkboard notice, and a combo bundle idea tailored to your shop and neighborhood.
- **Try It in One Click (No Login Needed):** Includes built-in presets (*Artisanal Bakery*, *Neighborhood Kirana*, and *Community Pharmacy*) so anyone can test the full flow immediately.

---

## 2. Architecture

```text
[ Browser / Mobile Client ]
       │  (HTTPS / JSON)
       ▼
[ Cloud Run Container ] ── FastAPI ── Security Headers + Rate Limiting + Size Guard
       │                                   │
       │ (Serves built Vite frontend)      ├──► Deterministic Stock Triage Engine
       ▼                                   │
  index.html + JS                          └──► Gemini API (google-genai SDK, server-side key)
```

- **Frontend:** TypeScript (`strict` mode), Vite, plain semantic HTML/CSS, WCAG 2.1 AA-minded accessibility, Light/Dark theme support.
- **Backend:** Python 3.12, FastAPI, Pydantic v2, Uvicorn, `google-genai` SDK.
- **Deployment:** Single multi-stage Docker container running on Google Cloud Run (`/` serves the frontend, `/api/*` serves the backend).

---

## 3. Environment Variables

| Variable | What It Does | Required | Default |
|---|---|---|---|
| `GEMINI_API_KEY` | Your Google Gemini API key (used server-side only) | Yes (prod) | `""` |
| `GEMINI_MODEL` | Gemini model name | No | `gemini-flash-lite-latest` |
| `ALLOWED_ORIGINS` | Comma-separated allowed CORS origins (empty = same-origin only) | No | `http://localhost:5173,http://localhost:8000` |
| `RATE_LIMIT` | Max AI requests per minute per IP | No | `10` |
| `PORT` | Port the web server listens on | No | `8000` |

---

## 4. Quickstart (< 2 Minutes)

### Prerequisites
- Python 3.12+
- Node.js 20+

### Step 1: Clone & Configure `.env`
```bash
git clone https://github.com/myself-moons/ShineShop.git
cd ShineShop
cp .env.example .env
# Open .env and add your GEMINI_API_KEY
```

### Step 2: Set Up Virtual Environment & Run the Backend
```bash
python -m venv .venv
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
# Linux/macOS: source .venv/bin/activate
pip install -r backend/requirements-dev.txt
python -m uvicorn app.main:app --app-dir backend --reload --port 8000
```
Health check: `http://localhost:8000/api/health`

### Step 3: Run the Frontend (Development)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## 5. Running Tests

### Backend Tests & Lint (`pytest` — 38 tests, 98.18% coverage)
All backend tests mock the Gemini client and run offline with no API key:
```bash
python -m pytest -c backend/pytest.ini backend
python -m ruff check --config backend/pyproject.toml backend/app backend/tests
```

### Frontend Tests, Lint & Build (`Vitest` — 15 tests)
```bash
cd frontend
npm run lint
npm run test
npm run build
```

---

## 6. Docker & Cloud Run Deploy

### Run Locally in Docker
```bash
docker build -t shineshop:latest .
docker run -p 8000:8000 -e GEMINI_API_KEY="your-key" shineshop:latest
```
Open `http://localhost:8000` to view both the UI and API.

### Deploy on Google Cloud Run (Console)
1. In **Cloud Run**, create a service connected to the `main` branch using `/Dockerfile`.
2. Enable **Allow unauthenticated invocations** so judges and users can access it without logging in.
3. Set `GEMINI_MODEL=gemini-flash-lite-latest` and attach `GEMINI_API_KEY` from **Secret Manager**.

---

## 7. Security & Accessibility Highlights

- **Server-Side Keys Only:** Secrets live in Secret Manager / `.env` (never in the browser or git history).
- **Strict Security Headers:** CSP (`script-src 'self'; style-src 'self'; frame-ancestors 'none'; object-src 'none'`), `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, and `Permissions-Policy`.
- **Abuse Protection:** Strict Pydantic v2 input validation, 64 KB payload limit (`413`), and sliding-window IP rate limiting (`429` + `Retry-After`).
- **Prompt-Injection Defense:** User text is isolated inside `<user_input>...</user_input>` tags (case-insensitive sanitization), sale prices are computed deterministically, model output is validated against a JSON schema, and the UI renders text strictly via `textContent` (never `innerHTML`).
- **WCAG 2.1 AA-Minded Accessibility:** Skip-to-content link, keyboard navigation with visible focus rings, `aria-live` status updates, > 4.5:1 contrast, mobile support down to 320px, and zero-flicker Light/Dark theme switching.
