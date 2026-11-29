# ShineShop — Backlog of Gaps & Improvements

This document tracks remaining improvements and medium/low-priority gaps identified during the pre-submission audit, reserved for post-Attempt 1 / Phase 7–8 iteration.

---

## 1. Security Improvements
1. **Streaming Chunked Payload Guard (`backend/app/security.py`):**
   - `RequestSizeLimitMiddleware` currently calls `await request.body()` when `Content-Length` is missing. Replace with a pure ASGI middleware wrapping `receive` to abort immediately if cumulative streamed bytes exceed `MAX_BODY_BYTES` (64 KB), preventing OOM DoS on chunked requests.
2. **Strict CSP `style-src 'self'` (`backend/app/security.py`, `frontend/public/theme-init.js`, `frontend/src/ui/theme.ts`):**
   - Remove `'unsafe-inline'` from `Content-Security-Policy` `style-src` by defining `color-scheme: light;` / `color-scheme: dark;` purely via CSS `[data-theme="dark"]` selectors rather than programmatic `document.documentElement.style.colorScheme` (update `frontend/tests/theme.test.ts` accordingly).
3. **Eliminate Module-Level Mutable Singletons (`backend/app/security.py`, `backend/app/services/llm.py`):**
   - Attach `PromoCache` and `SlidingWindowRateLimiter` to `app.state` in `create_app()` instead of module-level globals to eliminate global mutable state completely.

---

## 2. Efficiency & Performance
1. **Optimize Cold-Start & Gemini Latency (< 5s target):**
   - Reuse a persistent `genai.Client` singleton across requests via `app.state` instead of lazy instantiation per service instance.
   - Benchmark live `POST /api/triage` latency on Cloud Run (`asia-southeast1`) and evaluate prompt brevity or `gemini-2.5-flash-lite` vs `gemini-flash-lite-latest` for sub-3s P95 latency.
2. **Static Asset Cache Headers:**
   - Configure `Cache-Control: public, max-age=31536000, immutable` for hashed `/assets/*` bundles served by FastAPI.

---

## 3. Code Quality & Tooling
1. **Add ESLint to Frontend (`frontend/package.json`):**
   - Add an `eslint` configuration and `npm run lint` script to enforce TypeScript/DOM best practices alongside `tsc --noEmit`.
2. **Deduplicate Dark-Mode CSS Tokens (`frontend/src/styles/main.css`):**
   - Avoid repeating the 24 dark-mode custom properties between `[data-theme="dark"]` and `@media (prefers-color-scheme: dark)` (or rely strictly on `theme-init.js` + `[data-theme="dark"]` with light fallback).
3. **Remove Non-Null Assertions (`!`) in TypeScript (`frontend/src/ui/form.ts`, `frontend/src/main.ts`):**
   - Replace `querySelector(...)!` and `liveStatusEl!` with explicit runtime null checks or helper getters.

---

## 4. Accessibility & UX Polish
1. **Row Numbering Consistency in Dynamic Inventory Rows (`frontend/src/ui/form.ts`):**
   - When items are removed and new items are added, recalculate visible/screen-reader item indices (`Inventory Item 1..N` and `Remove inventory item 1..N`) sequentially instead of using a monotonically increasing `rowIdCounter`.
2. **Focus Feedback on Copy Action (`frontend/src/ui/results.ts`):**
   - Keep button accessible name stable or pair `"Copied!"` visual feedback with `aria-label` so screen readers don't lose context on the focused button.

---

## 5. Problem Statement Alignment (Stretch / Attempt 2 Candidates)
1. **Quick-Paste Spreadsheet / CSV / Text Parser:**
   - Add an optional "Paste Spreadsheet / Notes" collapsible input allowing merchants to paste raw lines (e.g., `Sourdough Loaf, 7, 1 day, 160`) and auto-populate the inventory rows deterministically.
2. **Print-Ready In-Store Flash Deal Flyer:**
   - Add a `@media print` stylesheet and a "Print Counter Sign" button on the In-Store Chalkboard card so small shops can print and tape deals directly on shelves or counters.
