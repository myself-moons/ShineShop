# Functional Requirements Specification (FRS)

**Project:** ShineShop
**Depends on:** `docs/SRS.md`
**Status:** APPROVED

---

## 1. Functional Requirements

| ID | Requirement | Priority | Traces to |
|---|---|---|---|
| FR-1 | User can load 1-click merchant presets (Bakery, Grocery, Pharmacy) or enter custom inventory items. | Must | SRS 1.2, 2.1 |
| FR-2 | Backend validates all inputs (types, string length limits, item count bounds) and returns structured field-level errors. | Must | NFR-SEC-2 |
| FR-3 | Deterministic triage service classifies items into `URGENT_CLEARANCE`, `DEAD_STOCK`, `RESTOCK_ALERT`, or `HEALTHY` based on expiry and velocity thresholds. | Must | SRS 1.1, 2.1 |
| FR-4 | Backend constructs a secure, structured prompt to Gemini with system instructions and delimited user data, returning structured promotional copy. | Must | SRS 1.1, NFR-SEC-5 |
| FR-5 | Frontend renders the triage breakdown and promotion cards with 1-click "Copy WhatsApp Message" and "Copy In-Store Sign" buttons. | Must | SRS 2.1 |
| FR-6 | While waiting for analysis, UI displays accessible loading indicator (`aria-live="polite"`), disabling the submit button to prevent double-submissions. | Must | NFR-EFF-1, NFR-A11Y-4 |
| FR-7 | Accessible error state announced to screen readers (`role="alert"`) with actionable retry option. | Must | NFR-A11Y-4 |
| FR-8 | Health check endpoint `GET /api/health` reports status for Cloud Run lifecycle and test probes. | Must | SRS 5 |
| FR-9 | Complete keyboard accessibility (Tab, Enter, Escape, Space), visible focus rings, and skip link. | Must | NFR-A11Y-3 |
| FR-10 | Light & Dark theme toggle with system preference detection (`prefers-color-scheme`), local storage persistence, and zero-flicker reload. | Must | NFR-A11Y-7 |

---

## 2. User Journeys

### J-1 Core Journey (Submission & Demo)
1. User opens the application landing page.
2. User can immediately click a preset button (*"🥖 Artisanal Bakery"*, *"🛒 Neighborhood Kirana"*, or *"💊 Community Pharmacy"*) to auto-populate sample inventory, or manually add/edit items.
3. User clicks **"Triage Stock & Generate Promos"** (or presses Enter).
4. Button enters disabled loading state; screen reader announces *"Analyzing inventory and generating promotions..."*.
5. Response arrives in < 4 seconds. Focus moves to the Results section (`tabindex="-1"`).
6. User reviews:
   - **Triage Summary Badges**: Count of items requiring urgent clearance, dead stock, and restock.
   - **Action Table**: Items tagged with status and recommended discount/action.
   - **WhatsApp Broadcast Promo Box**: Pre-formatted with emojis and call to action; user clicks "Copy Message" to copy to clipboard.
   - **In-Store Flash Notice Box**: Short, punchy copy for chalkboard or printed counter notice.

### J-2 Error Journeys
- **Validation Error (422):** Form displays inline error associated via `aria-describedby` (e.g., negative price, empty item name).
- **Rate Limit (429):** Alert banner displays: *"Too many requests. Please wait a few moments before trying again."*
- **Upstream Gemini Failure (502/504):** Alert banner displays: *"Unable to generate promotions at this moment. You can still view stock triage, or try again."*
- **Network / Internal Error (500):** Clean fallback message without leaking server tracebacks.

### J-3 Theme Customization Journey
1. User lands on page; system immediately evaluates `prefers-color-scheme: dark` or previous saved preference without screen flickering.
2. User can activate the theme toggle button in the header (via mouse click or keyboard Enter/Space).
3. Theme switches smoothly between Light Mode and Dark Mode; screen readers announce *"Theme changed to dark mode"* / *"Theme changed to light mode"*.
4. All text, badges, borders, and form controls maintain >= 4.5:1 text contrast and >= 3:1 UI element contrast.
5. User preference is saved in `localStorage` for future visits.

---

## 3. API Contract

### 3.1 `GET /api/health`
**Response (200 OK):**
```json
{
  "status": "ok",
  "version": "1.0.0",
  "service": "ShineShop"
}
```

### 3.2 `POST /api/triage`
**Request Body:**
```json
{
  "store_name": "Corner Fresh Mart",
  "store_type": "grocery",
  "target_audience": "Local apartment residents and evening shoppers",
  "items": [
    {
      "name": "Greek Yogurt Cups (Pack of 4)",
      "quantity": 12,
      "days_until_expiry": 2,
      "original_price": 180.0,
      "is_fast_moving": false,
      "days_idle": 4
    },
    {
      "name": "Organic Whole Milk 1L",
      "quantity": 3,
      "days_until_expiry": 5,
      "original_price": 75.0,
      "is_fast_moving": true,
      "days_idle": 0
    }
  ],
  "promo_tone": "urgent_clearance"
}
```

**Response Body (200 OK):**
```json
{
  "summary": {
    "total_items": 2,
    "urgent_clearance_count": 1,
    "dead_stock_count": 0,
    "restock_alert_count": 1,
    "healthy_count": 0
  },
  "triage_items": [
    {
      "name": "Greek Yogurt Cups (Pack of 4)",
      "status": "URGENT_CLEARANCE",
      "recommended_discount_pct": 30,
      "action_advice": "Expires within 2 days (12 units left). Launch a 30% flash clearance or combo deal today."
    },
    {
      "name": "Organic Whole Milk 1L",
      "status": "RESTOCK_ALERT",
      "recommended_discount_pct": 0,
      "action_advice": "Stock low (3 units left) for a fast-moving item. Reorder today."
    }
  ],
  "promotions": {
    "whatsapp_message": "🥛 *Special Flash Offer from Corner Fresh Mart!* 🎉\n\nHey neighbors! Grab our creamy Greek Yogurt Cups at *35% OFF* today only! Perfect for a healthy breakfast or snack.\n\n📍 Visit us before 9 PM today or reply to this message to reserve yours!\n\n_Limited to remaining 12 packs!_",
    "instore_chalkboard": "TODAY ONLY: Greek Yogurt Cups 35% OFF while supplies last!",
    "bundle_suggestion": "Buy 2 Greek Yogurts, get 10% off any Granola pack!"
  },
  "meta": {
    "model": "gemini-flash-lite-latest",
    "cached": false,
    "latency_ms": 1150
  }
}
```

**Error Envelope (422, 429, 502, 500):**
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request payload",
    "fields": {
      "items": "At least 1 item is required (maximum 20)."
    }
  }
}
```

---

## 4. Backend Components

- `app/config.py`: Reads `GEMINI_API_KEY`, `GEMINI_MODEL`, `ALLOWED_ORIGINS`, `RATE_LIMIT`. Fails fast on startup if key is missing.
- `app/schemas.py`: Pydantic models for request validation, triage responses, and error envelope.
- `app/security.py`: Security headers (CSP, X-Content-Type-Options, etc.), in-memory rate limiting, and payload size guard.
- `app/services/triage.py`: Deterministic triage business logic (expiry window, dead stock calculation, recommended discount percentages).
- `app/services/llm.py`: Google GenAI wrapper with delimited user data, structured JSON output mode, timeout, retry, and error mapping.
- `app/routes/triage.py`: Router for `/api/triage`.
- `app/main.py`: FastAPI app initialization, middleware, error handlers, static file mounting.

---

## 5. Frontend Components

- `src/index.html`: Semantic landmarks (`header`, `main`, `footer`), skip link, accessibility landmarks.
- `src/main.ts`: Application state orchestration and event handling.
- `src/api.ts`: Typed API client handling network requests and mapping server errors.
- `src/ui/form.ts`: Form renderer with preset buttons and accessible input fields.
- `src/ui/results.ts`: Safe DOM rendering of triage badges, table, and WhatsApp/In-store copy boxes.
- `src/ui/theme.ts`: Accessible theme controller managing Light and Dark modes with system sync and local persistence.
- `src/styles/main.css`: CSS with high contrast colors, focus outlines, responsive breakpoints, and reduced-motion queries.
