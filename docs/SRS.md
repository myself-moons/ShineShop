# Software Requirements Specification (SRS)

**Project:** ShineShop
**Event:** PromptWars x Techvanza (Quastech) — single-day hackathon, 09:00-18:00
**Status:** APPROVED

---

## 1. Problem Statement

> **AI-Powered Inventory & Hyperlocal Promo Assistant:**
> Transforming daily shop inventory into automated stock triage and ready-to-share neighborhood promotions.
>
> **Problem Background/Statement:**
> Independent local businesses—such as neighborhood grocery stores, bakeries, pharmacies, and boutiques—face growing pressure from quick-commerce platforms. Most shop owners still track stock manually on paper or basic spreadsheets, resulting in avoidable dead stock, missed product expiry dates, and unexpected stockouts of fast-moving items.
> At the same time, small merchants rarely have the time, tools, or marketing expertise required to convert excess or near-expiry inventory into timely local sales through neighborhood channels like WhatsApp or in-store displays.

### 1.1 Our interpretation
- **Who is the user?** Independent local retail owners (neighborhood grocery/kirana stores, bakeries, pharmacies, and boutiques).
- **What pain point are we solving?** Manual inventory leading to wasted stock, overlooked expiries, unexpected stockouts, and inability to market surplus inventory locally.
- **What is the single most valuable outcome for that user?** Instant automated stock triage (critical alerts) paired with copy-ready, persuasive WhatsApp broadcast messages and in-store flash-sale promos to immediately drive neighborhood footfall/orders.
- **What does "AI-powered" mean in this solution?**
  - **Deterministic Code:** Parses inventory entries, calculates urgency levels (expiry proximity, sales velocity, dead stock risks), and calculates recommended clearance discount bands.
  - **Gemini LLM:** Crafts compelling, context-aware hyperlocal marketing promos (tailored WhatsApp broadcasts with emojis/call-to-actions, combo bundle ideas, and punchy in-store display copy) specific to the store type and neighborhood vibe.

### 1.2 Success definition
A judge opening the live URL can, within 60 seconds and without logging in, choose a 1-click merchant preset (or paste inventory lines), click "Triage & Generate Promos", and immediately receive clear stock alerts and ready-to-share neighborhood promotional copy.

---

## 2. Scope

### 2.1 In scope (MVP — Attempt 1)
1. **Inventory Input & Presets:** Clean form and quick-paste input with 1-click sample presets (Neighborhood Grocery, Artisanal Bakery, Community Pharmacy).
2. **Automated Stock Triage:** Categorizes stock items into `URGENT_EXPIRY`, `DEAD_STOCK`, `RESTOCK_NEEDED`, or `HEALTHY` with actionable operational advice.
3. **Hyperlocal Promo Generation:** AI-generated ready-to-share WhatsApp broadcast message (with 1-click copy) and in-store chalkboard/bulletin flash deal copy.
4. **Dual Accessible Theme Engine:** WCAG 2.1 AA compliant Light and Dark theme with OS auto-detection (`prefers-color-scheme`), manual toggle with zero-flicker reload, persistent user preference, and live screen-reader announcements.
5. **Zero-login Public Web App:** Fully accessible, fast, deployed on Google Cloud Run.

### 2.2 Out of scope for MVP (stretch, only if time remains)
- Export to PDF / print flyer layout.
- Persistent database/history (keep stateless for maximum reliability and speed).
- SMS or direct WhatsApp Business API integrations (requires external business credentials).

---

## 3. Stakeholders and Users
| Role | Description | Needs |
|---|---|---|
| Primary user | Independent local merchant | Fast input, zero learning curve, clear stock alerts, ready-to-use WhatsApp copy |
| Evaluator (judge / AI engine) | Opens repo, live URL, LinkedIn post | 1-click demo capability, clean code, high contrast WCAG a11y, security, tests |

---

## 4. Competition Constraints (from Official Participant Guide)
| ID | Constraint |
|---|---|
| C-1 | Public GitHub repo, **exactly one branch** (`main`), **< 10 MB**, URL ends with `.git` |
| C-2 | Deployed URL publicly reachable, **no login barrier** |
| C-3 | Public LinkedIn post that explicitly maps solution to the problem statement |
| C-4 | Max 2 submission attempts; **latest score counts**; deadline 18:00 sharp |
| C-5 | Evaluated on: Code Quality, Security, Efficiency, Testing, Accessibility, Problem Statement Alignment |

---

## 5. System Overview

```
Browser (TypeScript strict, semantic HTML & CSS)
      │  HTTPS (JSON)
      ▼
Cloud Run container ── FastAPI ── validation / rate limit / security headers
      │                               │
      │ serves built static frontend  ▼
      │                         Service layer ──► Deterministic Triage Logic
      ▼                               │       ──► Gemini API (google-genai SDK)
  index.html + JS                     │
```

- Single Cloud Run service serves both the API (`/api/*`) and the static frontend (`/`).
- Gemini API key injected via environment variable / Secret Manager.
- Stateless, lightweight, fast.

---

## 6. Non-Functional Requirements (map 1:1 to scoring)

### 6.1 Code Quality (NFR-CQ)
- NFR-CQ-1: Layered structure (`routes/` -> `services/` -> `schemas.py`).
- NFR-CQ-2: Python type hints, strict TypeScript; zero linter errors.
- NFR-CQ-3: Clear README covering problem alignment, setup, and architecture.

### 6.2 Security (NFR-SEC)
- NFR-SEC-1: Zero secrets in repo; `.env.example` only.
- NFR-SEC-2: All inputs validated with Pydantic v2 (min/max length, allowed enums, item limits).
- NFR-SEC-3: Rate limiting on the triage/promo endpoint (default 10 req/min/IP).
- NFR-SEC-4: Security headers (CSP, X-Content-Type-Options, X-Frame-Options, Referrer-Policy).
- NFR-SEC-5: Prompt-injection hygiene: user inventory strings delimited and tagged as untrusted data; model output never executed.
- NFR-SEC-6: Generic client error messages; no internal stack traces leaked.
- NFR-SEC-7: Pinned dependencies; small surface area.

### 6.3 Efficiency (NFR-EFF)
- NFR-EFF-1: 12s timeout per attempt and single bounded retry on transient Gemini calls.
- NFR-EFF-2: Capped `max_output_tokens` (800 tokens max) and structured JSON output.
- NFR-EFF-3: In-memory cache for identical inventory requests.
- NFR-EFF-4: Multi-stage Dockerfile based on `python:3.12-slim` keeping production image compact.
- NFR-EFF-5: Typical response under 4 seconds.

### 6.4 Testing (NFR-TST)
- NFR-TST-1: pytest test suite achieving >= 80% coverage on `backend/app`.
- NFR-TST-2: Gemini client mocked in all test runs (runs completely offline).
- NFR-TST-3: Tests cover happy path, schema errors, rate limiting, security headers, and Gemini timeouts.
- NFR-TST-4: Vitest tests for frontend API client and safe DOM rendering.

### 6.5 Accessibility (NFR-A11Y) — WCAG 2.1 AA
- NFR-A11Y-1: Semantic landmarks (`header`, `main`, `footer`), single `h1`, logical headings.
- NFR-A11Y-2: All form fields properly labelled; `aria-describedby` for errors.
- NFR-A11Y-3: Full keyboard operation, visible focus outlines, "Skip to main content" link.
- NFR-A11Y-4: Status announcements using `aria-live="polite"` and `role="alert"`.
- NFR-A11Y-5: Contrast ratio >= 4.5:1 for body copy and 3:1 for controls in both Light and Dark modes.
- NFR-A11Y-6: Responsive down to 320px; respects `prefers-reduced-motion`; functional at 200% zoom.
- NFR-A11Y-7: Accessible Light & Dark theme toggle with system preference detection (`prefers-color-scheme`), zero-flicker loading, and persistent choice in `localStorage`.

### 6.6 Problem Statement Alignment (NFR-ALN)
- NFR-ALN-1: Directly addresses independent shop inventory triage and neighborhood promos.
- NFR-ALN-2: 1-click sample presets allow judges to experience the app in 10 seconds.
- NFR-ALN-3: Ready-to-copy WhatsApp messages tailored for neighborhood customer engagement.

---

## 7. Technical Constraints
- Python 3.12, FastAPI, Pydantic v2; TypeScript + Vite; `google-genai` SDK.
- Deployment: Google Cloud Run, single container, unauthenticated public access.
- Repo size < 10 MB, single branch `main`.
