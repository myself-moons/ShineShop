# GEMINI.md — Project Rules for the Antigravity Agent

> Read this file first in every session. Then read `docs/SRS.md`, `docs/FRS.md` and `docs/phases.md`.
> If anything here conflicts with a chat instruction, ask before deviating.

## 1. Project in one paragraph
A hackathon project (PromptWars x Techvanza) built in ONE day (09:00-18:00). It is an AI-powered web app:
Python (FastAPI) backend + TypeScript frontend, calling the Gemini API, deployed on Google Cloud Run.
The exact problem statement lives in `docs/SRS.md` section 1. Solve THAT first; extras come later.

## 2. Scoring we are optimised for (AI evaluator, 6 parameters)
1. Code Quality  2. Security  3. Efficiency  4. Testing  5. Accessibility  6. Problem Statement Alignment
Every change you make should not hurt any of these. When unsure, favour the simpler option.

## 3. Hard repository constraints (violating any = submission rejected)
- **ONE branch only: `main`.** NEVER create, push or switch to another branch. No feature branches, no tags-as-branches.
- Repo must stay **under 10 MB**. Never commit `node_modules/`, `dist/`, `.venv/`, `__pycache__/`, datasets, images > 200 KB, binaries, or model weights.
- Repo is public: **no secrets anywhere** (code, docs, tests, git history, Dockerfile, comments). Use environment variables only.
- Keep `.gitignore` and `.dockerignore` up to date.

## 4. Tech stack (do not swap without asking)
| Layer | Choice |
|---|---|
| Backend | Python 3.12, FastAPI, Pydantic v2, uvicorn |
| AI | Gemini API via the official `google-genai` SDK; model name from env var `GEMINI_MODEL` |
| Frontend | TypeScript + Vite, plain semantic HTML/CSS (no heavy UI framework unless the SRS requires it) |
| Backend tests | pytest, pytest-cov, httpx/TestClient. The Gemini client is ALWAYS mocked in tests |
| Frontend tests | Vitest (a few focused tests) |
| Deploy | Single container (multi-stage Dockerfile) on Cloud Run, unauthenticated access |
| Database | NONE by default. Only add if SRS says so, behind a repository interface (Firestore preferred) |

## 5. Repository layout (target)
```
/
├── GEMINI.md
├── README.md
├── Dockerfile
├── .dockerignore  .gitignore  .env.example
├── docs/            SRS.md  FRS.md  phases.md
├── backend/
│   ├── app/   main.py  config.py  schemas.py  security.py
│   │          routes/  services/(llm.py, ...)  
│   ├── tests/
│   └── requirements.txt  (pinned)
└── frontend/
    ├── src/   index.html  main.ts  api.ts  ui/  styles/
    ├── tests/
    └── package.json  vite.config.ts  tsconfig.json
```

## 6. Coding standards
**Python:** type hints everywhere, small functions, docstrings on public functions, no bare `except`, no `print` (use `logging`), no global mutable state, config only via `config.py` reading env vars. Format with `ruff`/`black` style.
**TypeScript:** `strict` mode on, no `any`, no `innerHTML` with dynamic data (use `textContent`/DOM APIs), one responsibility per module, named exports.
**General:** meaningful names, no dead code, no commented-out code, no TODO left behind at submission time, no duplicated logic.

## 7. Security rules (non-negotiable)
- Secrets (`GEMINI_API_KEY`, etc.) come from env vars / Secret Manager. Provide `.env.example` with placeholders only.
- The Gemini key is used **server-side only**. The browser never sees it.
- Validate ALL input with Pydantic (types, min/max length, allowed values). Reject oversized payloads.
- Treat user text as untrusted: keep it separate from system instructions in prompts, and never execute or `eval` model output.
- Render model output safely in the UI (escape / `textContent`).
- Rate limit the AI endpoint, restrict CORS to the deployed origin, add security headers (CSP, X-Content-Type-Options, X-Frame-Options, Referrer-Policy).
- Return generic error messages to clients; log details server-side without logging secrets or full user input.
- Pin dependency versions; avoid unnecessary packages.

## 8. Accessibility rules (WCAG 2.1 AA target)
- Semantic landmarks (`header`, `nav`, `main`, `footer`), one `h1`, logical heading order.
- Every control has a visible label; add ARIA only where native HTML is insufficient.
- Full keyboard operation, visible focus ring, "Skip to main content" link, no keyboard traps.
- Async results/errors announced via `aria-live` regions; move focus sensibly after actions.
- Colour contrast >= 4.5:1 for text, >= 3:1 for UI components; never rely on colour alone.
- Respect `prefers-reduced-motion`; layout works at 200% zoom and on mobile.
- `<html lang="en">`, descriptive `<title>`, alt text on meaningful images.

## 9. Testing rules
- Every backend route and service has pytest tests: happy path, validation failure, upstream (Gemini) failure, rate limit.
- No test may call the real Gemini API or need a real key.
- Target >= 80% backend coverage. Run `pytest --cov=app` before declaring a phase done.
- Frontend: Vitest tests for API client and key UI logic.

## 10. Efficiency rules
- Smallest dependency set that works. Set timeouts on all outbound calls. Cache or de-duplicate identical requests where sensible.
- Keep prompts short and structured; cap `max_output_tokens`.
- Do not call the LLM when a deterministic function can answer.

## 11. Working agreement for the agent
- Work **phase by phase** following `docs/phases.md`. Do one phase at a time and stop for review at the end of each.
- Before coding a phase, restate the plan in <= 8 bullets. After coding, list files changed and how to run/test.
- Do not invent requirements. If the SRS is ambiguous, ask.
- Never run destructive commands (force-push, history rewrite, deleting the repo) and never push to any branch except `main`.
- Never print or commit secrets. If you find one, stop and tell the user.
