# phases.md — Build Plan and Antigravity Prompts

**How to use:** Work top to bottom. At the start of each phase, paste the prompt in the box (after replacing `{{...}}`).
Review the output, run the checks, then move on. Do not let the agent skip ahead.

**Timeline (event day, 09:00-18:00)**
| Time | Phase |
|---|---|
| Before 09:00 | Phase 0 — Skeleton and proven deploy |
| 09:00-09:30 | Phase 1 — Read problem, fill SRS/FRS |
| 09:30-11:00 | Phase 2 — Backend core |
| 11:00-12:30 | Phase 3 — Frontend (parallel with Phase 2 once contract is fixed) |
| 12:30-13:30 | Phase 4 — Integrate and deploy (first live version) |
| 13:30-14:30 | Phase 5 — Tests and security hardening |
| 14:30-15:00 | Phase 6 — Pre-submit checklist, LinkedIn post, **Submit Attempt 1** |
| 15:00-16:30 | Phase 7 — Fix from AI feedback |
| 16:30-17:30 | Phase 8 — Verify, **Submit Attempt 2 only if clearly better**; stretch features go only before this |
| 17:30-18:00 | Buffer. Do NOT start anything new. |

Golden rules: one branch (`main`), repo < 10 MB, no secrets, repo URL ends in `.git`, latest score counts.

---

## Phase 0 — Skeleton and proven deploy (BEFORE 09:00)

**Goal:** a hello-world FastAPI + static page already live on Cloud Run, with tests and CI-free workflow ready.

**Manual prep (you):**
- [ ] GCP project created, billing enabled, Cloud Run + Cloud Build + Artifact Registry + Secret Manager APIs enabled
- [ ] Logged into Google Cloud Console (web UI deployment)
- [ ] Gemini API key stored in Secret Manager (and local `.env` for local runs, never committed)
- [ ] Empty public GitHub repo created; default branch `main`
- [ ] Node 20+, Python 3.12 installed

**Prompt for Antigravity:**
```
Read GEMINI.md, docs/SRS.md and docs/FRS.md fully.
Task (Phase 0 only): create the project skeleton exactly as the layout in GEMINI.md section 5.
- backend: FastAPI app factory in app/main.py, config.py reading env vars (GEMINI_API_KEY, GEMINI_MODEL, ALLOWED_ORIGINS, RATE_LIMIT) with fail-fast on missing required vars, GET /api/health, pinned requirements.txt.
- backend/tests: pytest setup and one passing test for /api/health. Add pytest.ini with coverage config.
- frontend: Vite + TypeScript (strict) with a minimal accessible index.html (landmarks, skip link, lang, one h1) and a Vitest config with one trivial passing test.
- Dockerfile: multi-stage (node build -> python:3.12-slim runtime), runs uvicorn on $PORT, serves the built frontend as static files from FastAPI at "/".
- .gitignore, .dockerignore, .env.example (placeholders only), README.md stub.
Do NOT add features. Do NOT create branches. Show me how to run backend, frontend, tests and the docker build locally.
```

**Deploy check (you, via Google Cloud Console):**
1. Open Cloud Run in Google Cloud Console -> Create Service -> Continuously deploy from repository (`ShineShop`, branch `^main$`, Dockerfile `/Dockerfile`).
2. Allow unauthenticated invocations.
3. Add env var `GEMINI_MODEL` (e.g. `gemini-flash-lite-latest`) and mount secret `GEMINI_API_KEY` from Secret Manager.
4. Confirm `https://<service-url>/api/health` returns 200 from an incognito window.

**Done when:** hello-world is live, `pytest` passes, first commit is on `main`.

---

## Phase 1 — Understand the problem (09:00-09:30)

**You do:** paste the verbatim problem statement into `docs/SRS.md` section 1. Then ask Antigravity (this chat) to help scope the MVP: one user, one core journey, 3 features max.

**Prompt for Antigravity (after you edit the docs):**
```
Re-read docs/SRS.md and docs/FRS.md; I have filled in the problem statement and requirements.
1. Summarise the problem and the core user journey in <= 6 bullets.
2. List any ambiguity or missing detail you see in the SRS/FRS and any risks.
3. Propose the final API contract (FRS section 3) for the core journey, as JSON examples.
Do not write code yet. Wait for my approval.
```

**Done when:** you approve the summary and the API contract is frozen.

---

## Phase 2 — Backend core (09:30-11:00)

**Prompt:**
```
Implement the backend for the approved API contract in docs/FRS.md (Phase 2 only).
Requirements:
- schemas.py: Pydantic v2 models for request, response and the error envelope; strict length limits and allowed values.
- services/llm.py: wrapper around the google-genai SDK. System instruction + user input delimited as <user_input>...</user_input>, JSON-structured output validated against the response model, timeout, one retry, mapping of SDK errors to UPSTREAM_ERROR. Model name from config. Never log the API key or full user input.
- services/{{domain}}.py: any deterministic logic that should run without the LLM.
- routes: thin router for POST /api/{{ENDPOINT}}; global exception handlers returning the error envelope with generic messages.
- Follow GEMINI.md sections 6, 7 and 10.
Also write pytest tests for each new module with the Gemini client mocked (happy path, validation error, upstream error, malformed model output). Run the tests and show coverage.
Stop when done and list files changed.
```

**Done when:** `pytest --cov=app` green; a manual `curl` to the endpoint works locally with the real key.

---

## Phase 3 — Frontend (11:00-12:30)

**Prompt:**
```
Build the frontend (Phase 3 only) for the API contract in docs/FRS.md section 3, in TypeScript strict mode with Vite.
- api.ts: typed fetch client using types that mirror the contract; timeout; maps error codes (VALIDATION_ERROR, RATE_LIMITED, UPSTREAM_ERROR, INTERNAL) to friendly messages.
- UI per FRS section 5 and journeys J-1 / J-2: labelled form, inline validation, loading state, result section, error banner.
- Render model output ONLY with textContent/DOM APIs. Never innerHTML with dynamic data.
Accessibility requirements (must all be met, see GEMINI.md section 8):
  semantic landmarks, one h1, skip link, labels bound to inputs, aria-describedby for errors, aria-invalid, aria-live="polite" for status, role="alert" for errors, focus moves to the result heading after success, visible focus ring, full keyboard operation, contrast >= 4.5:1 (state the colour pairs you used), prefers-reduced-motion respected, responsive down to 320px and usable at 200% zoom.
Design: clean, calm, high-contrast, minimal. No heavy UI libraries.
Add Vitest tests for api.ts error mapping and the safe result renderer.
When done, give me a manual keyboard-test script I can follow.
```

**Done when:** you can complete the journey with keyboard only; Lighthouse accessibility >= 95.

---

## Phase 4 — Integrate and deploy (12:30-13:30)

**Prompt:**
```
Integrate (Phase 4 only): make the FastAPI app serve the built frontend at "/" and the API under "/api". Update the Dockerfile so the frontend is built in a Node stage and only the static output is copied into the runtime image. Set ALLOWED_ORIGINS handling for same-origin in production. Update README.md with: purpose, "How this solves the problem statement", setup, run, test, deploy commands, architecture diagram (ASCII), env var table. Confirm the repo contains no node_modules, dist or secrets.
```

**You:** trigger a rebuild/deploy from the Google Cloud Console (or push to `main` if continuous deployment is configured), open the URL in incognito, and complete the core journey.

**Done when:** the live URL works end to end. **Commit and push to `main`.** You now have a safe, submittable version.

---

## Phase 5 — Tests and security hardening (13:30-14:30)

**Prompt:**
```
Hardening pass (Phase 5 only). Do not add features.
1. Security (GEMINI.md section 7): add security-headers middleware (CSP, X-Content-Type-Options, X-Frame-Options, Referrer-Policy), rate limiting on the AI endpoint (config via RATE_LIMIT), request body size limit, restrictive CORS, generic error messages. Check there are no hardcoded secrets anywhere, including tests and docs.
2. Prompt-injection hygiene: confirm user input is delimited and model output is validated and never executed.
3. Tests: add pytest tests for security headers, rate limiting (429 + Retry-After), oversized payload, missing env var fail-fast, and upstream timeout. Raise coverage to >= 80%.
4. Efficiency: remove unused dependencies, add timeouts, add simple in-memory caching for identical requests if it is safe for this domain, and cap max_output_tokens.
5. Code quality: run ruff/black (Python) and eslint/tsc (frontend); fix all findings; remove dead code and TODOs.
Report coverage numbers and a before/after list of changes.
```

**Done when:** all tests green, coverage >= 80%, lint clean.

---

## Phase 6 — Pre-submit checklist and Attempt 1 (14:30-15:00)

**Repository checks (run yourself):**
```bash
git branch -a                      # must show only main
du -sh .git . --exclude=node_modules   # whole repo well under 10 MB
git log -p | grep -iE "api[_-]?key|secret|token" # nothing real may appear
git remote -v                      # URL for submission must end with .git
```
- [ ] Repo is **public** (check in a logged-out browser window)
- [ ] Exactly **one branch**
- [ ] Submission URL looks like `https://github.com/myself-moons/<repo>.git`
- [ ] Live URL opens in incognito with no login and the core journey works
- [ ] README has "How this solves the problem statement"
- [ ] `.env` is not committed

**LinkedIn post template** (post from your own profile, then paste the post URL):
```
🚀 Built {{PROJECT_NAME}} at #PromptWars x Techvanza by Quastech!

The challenge: "{{ONE_LINE_PROBLEM_STATEMENT}}"

My solution: {{ONE_SENTENCE_WHAT_IT_DOES}} for {{TARGET_USER}}.
How it addresses the challenge:
✅ {{HOW_IT_SOLVES_POINT_1}}
✅ {{HOW_IT_SOLVES_POINT_2}}
✅ {{HOW_IT_SOLVES_POINT_3}}

Built with Python (FastAPI), TypeScript, Gemini API and Google Cloud Run — with tests, security hardening and WCAG-minded accessibility.

🔗 Live: {{LIVE_URL}}
💻 Code: {{REPO_URL_WITHOUT_.git}}

#PromptWars #Techvanza #GenAI #Gemini #GoogleCloud
```
Use the problem statement's own wording. Vague posts hurt alignment scoring.

**Submit Attempt 1** (all three links). Then read every piece of AI feedback carefully.

---

## Phase 7 — Targeted fixes from AI feedback (15:00-16:30)

Paste the feedback into the prompt. Fix the lowest-scoring parameters first.

**Prompt:**
```
The automated evaluator returned this feedback for my submission:
"""
{{PASTE_FEEDBACK_PER_PARAMETER}}
"""
Scores: Code Quality {{x}}, Security {{x}}, Efficiency {{x}}, Testing {{x}}, Accessibility {{x}}, Problem Alignment {{x}}.
1. Map each feedback item to specific files/lines in this repo.
2. Propose the smallest set of changes that addresses the lowest-scoring parameters first. List them and wait for my approval.
3. After approval, implement them, keep all existing tests green, and add tests for anything new.
Do not refactor unrelated code and do not add features.
```

---

## Phase 8 — Verify and decide on Attempt 2 (16:30-17:30)

- [ ] Re-run the full test suite, lint, Lighthouse accessibility
- [ ] Redeploy; confirm the live URL still works from incognito
- [ ] Re-run the Phase 6 repository checks (one branch, size, no secrets, `.git` suffix)
- [ ] Update the LinkedIn post only if the alignment feedback demanded it (edit, keep the same URL)
- [ ] Compare against Attempt 1 feedback: every flagged item addressed?

**Decision rule:** Submit Attempt 2 ONLY if every flagged issue is fixed and nothing regressed. A lower second score overwrites the first. If in doubt, keep Attempt 1 as final.

**Stretch features (only if Attempt 1 is already solid and before Phase 7 starts, otherwise skip):**
```
Add the following optional enhancement, without changing existing behaviour or API contract fields: {{STRETCH_IDEA}} (for example, a data-analysis component that enriches the LLM output). Keep it behind a clearly separated module, add tests, update README and keep accessibility and security rules from GEMINI.md.
```

---

## Appendix A — Useful snippets for prompts to Antigravity
- "Before coding, restate your plan in <= 8 bullets."
- "After coding, list files changed, how to run it, and how to test it."
- "Do not touch files outside the scope of this phase."
- "If a requirement is unclear, ask me instead of guessing."
- "Never create or push any branch other than main."

## Appendix B — Quick manual accessibility test
1. Unplug the mouse. Tab through the page: every control reachable, focus always visible, logical order.
2. Press Enter on the form: submits; result announced; focus lands on the result heading.
3. Trigger an error (empty input): message appears next to the field and is announced.
4. Zoom the browser to 200%: no horizontal scroll, nothing cut off.
5. Run Lighthouse > Accessibility; fix everything flagged.
6. Check contrast of text and buttons with a contrast checker (>= 4.5:1).
