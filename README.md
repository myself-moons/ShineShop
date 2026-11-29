# ShineShop — AI-Powered Inventory & Hyperlocal Promo Assistant

Transforming daily shop inventory into automated stock triage and ready-to-share neighborhood promotions.

Built for **PromptWars x Techvanza** (single-day hackathon).

---

## 1. How This Solves the Problem Statement

Independent local retail businesses (neighborhood grocery/kirana stores, bakeries, pharmacies, boutiques) face mounting pressure from quick-commerce delivery apps. Most shop owners track inventory manually on paper or rudimentary spreadsheets, leading to:
1. **Avoidable Dead Stock & Expiry Waste:** Overlooked products expiring on shelves.
2. **Unexpected Stockouts:** Fast-moving essentials running out unmonitored.
3. **Lack of Marketing Bandwidth:** Small merchants lack the time and copywriting expertise to quickly convert excess or near-expiry items into neighborhood sales.

**ShineShop solves this end-to-end:**
- **Deterministic Stock Triage:** Categorizes stock into `URGENT_CLEARANCE`, `DEAD_STOCK`, `RESTOCK_ALERT`, or `HEALTHY` with automated clearance discount recommendations.
- **AI-Powered Hyperlocal Promotions:** Uses Google Gemini to generate ready-to-share WhatsApp broadcast promos (with emojis, urgent call-to-actions, and combo deals) and in-store chalkboard flash deals.
- **Zero-Barrier 1-Click Evaluation:** Includes preset scenarios for instant demonstration without login or data setup.

---

## 2. Architecture

```
[ Browser / Mobile Client ]
       │  (HTTPS / JSON)
       ▼
[ Cloud Run Container ] ── FastAPI ── Security Headers Middleware + Rate Limiting
       │                                   │
       │ (Serves built Vite frontend)      ├──► Deterministic Triage Engine
       ▼                                   │
  index.html + JS                          └──► Gemini API (google-genai SDK, server-side key)
```

- **Frontend:** TypeScript (strict mode), Vite, semantic accessible HTML, WCAG 2.1 AA compliant.
- **Backend:** Python 3.12, FastAPI, Pydantic v2, uvicorn.
- **Deploy:** Single container multi-stage Docker build on Google Cloud Run.

---

## 3. Environment Variables

| Variable | Description | Required | Default |
|---|---|---|---|
| `GEMINI_API_KEY` | Google Gemini API key (server-side only) | Yes (prod) | `""` |
| `GEMINI_MODEL` | Gemini model ID | No | `gemini-flash-lite-latest` |
| `ALLOWED_ORIGINS` | Comma-separated CORS allowed origins | No | `http://localhost:5173,http://localhost:8000` |
| `RATE_LIMIT` | Max requests per minute per IP | No | `10` |
| `PORT` | Listening port for web server | No | `8000` |

---

## 4. Quickstart (< 2 Minutes)

### Prerequisites
- Python 3.12+
- Node.js 20+

### Step 1: Clone and Configure Environment
```bash
git clone https://github.com/myself-moons/ShineShop.git
cd ShineShop
cp .env.example .env
# Edit .env and insert your GEMINI_API_KEY
```

### Step 2: Create Virtual Environment & Run the Backend
```bash
python -m venv .venv
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
# Linux/macOS: source .venv/bin/activate
pip install -r backend/requirements.txt
python -m uvicorn app.main:app --app-dir backend --reload --port 8000
```
API Health Check: `http://localhost:8000/api/health`

### Step 3: Run the Frontend (Development)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## 5. Running Automated Tests

### Backend Tests (pytest + coverage >= 80%)
All backend tests run fully offline with mocked AI clients:
```bash
cd backend
python -m pytest
```

### Frontend Tests (Vitest)
```bash
cd frontend
npm run test
```

### Build Frontend
```bash
cd frontend
npm run build
```

---

## 6. Docker Build (Single Container)

To build and run the production image locally:
```bash
docker build -t shineshop:latest .
docker run -p 8000:8000 -e GEMINI_API_KEY="your-key" shineshop:latest
```
Visit `http://localhost:8000` to access the full application.

---

## 7. Security & Accessibility Highlights

- **Zero Secret Exposure:** Server-side API key injection only.
- **Security Headers:** Strict CSP, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`.
- **Input Validation:** Strict Pydantic v2 length, type, and count constraints.
- **Prompt Injection Defense:** User inputs isolated as data delimiters `<user_input>`.
- **WCAG 2.1 AA:** Fully keyboard-accessible, high contrast ratio (> 4.5:1 text, > 3:1 UI controls), skip-to-content navigation, screen-reader live announcements (`aria-live="polite"`).
- **Dual Accessible Themes:** Zero-flicker Light and Dark mode with automatic OS detection (`prefers-color-scheme`), accessible header toggle button, and persistent preference.
