/**
 * Typed API client module for ShineShop.
 */

export type StoreType = 'grocery' | 'bakery' | 'pharmacy' | 'boutique' | 'other';
export type PromoTone = 'urgent_clearance' | 'friendly_neighborhood' | 'festive_flash';
export type TriageStatus =
  | 'URGENT_CLEARANCE'
  | 'DEAD_STOCK'
  | 'RESTOCK_ALERT'
  | 'HEALTHY';

export interface HealthResponse {
  status: string;
  version: string;
  service: string;
}

export interface InventoryItemInput {
  name: string;
  quantity: number;
  days_until_expiry: number | null;
  original_price: number;
  is_fast_moving: boolean;
  days_idle: number;
}

export interface TriageRequest {
  store_name: string;
  store_type: StoreType;
  target_audience: string;
  items: InventoryItemInput[];
  promo_tone: PromoTone;
}

export interface TriageItemResult {
  name: string;
  status: TriageStatus;
  recommended_discount_pct: number;
  action_advice: string;
}

export interface TriageSummary {
  total_items: number;
  urgent_clearance_count: number;
  dead_stock_count: number;
  restock_alert_count: number;
  healthy_count: number;
}

export interface PromoCopy {
  whatsapp_message: string;
  instore_chalkboard: string;
  bundle_suggestion: string;
}

export interface TriageMeta {
  model: string;
  cached: boolean;
  latency_ms: number;
}

export interface TriageResponse {
  summary: TriageSummary;
  triage_items: TriageItemResult[];
  promotions: PromoCopy;
  meta: TriageMeta;
}

export interface ApiError {
  code: string;
  message: string;
  fields?: Record<string, string>;
}

export interface ApiErrorEnvelope {
  error: ApiError;
}

export class TriageApiError extends Error {
  public readonly code: string;
  public readonly status: number;
  public readonly fields?: Record<string, string>;
  public readonly retryAfter?: string;

  constructor(
    code: string,
    message: string,
    status: number,
    fields?: Record<string, string>,
    retryAfter?: string
  ) {
    super(message);
    this.name = 'TriageApiError';
    this.code = code;
    this.status = status;
    this.fields = fields;
    this.retryAfter = retryAfter;
  }
}

const REQUEST_TIMEOUT_MS = 26000;

/**
 * Map server error codes to clear, friendly user-facing messages.
 */
export function mapErrorMessage(
  code: string,
  serverMessage?: string,
  retryAfter?: string
): string {
  switch (code) {
    case 'VALIDATION_ERROR':
      return serverMessage || 'Please check the highlighted fields and try again.';
    case 'RATE_LIMITED':
      return retryAfter
        ? `Too many requests. Please wait ${retryAfter} seconds before trying again.`
        : 'Too many requests. Please wait a moment before trying again.';
    case 'UPSTREAM_ERROR':
      return "We couldn't generate promotions right now. Please try again in a few seconds.";
    case 'TIMEOUT':
      return 'The request took too long to respond. Please try again.';
    case 'NETWORK_ERROR':
      return 'Could not reach the ShineShop server. Please check your connection.';
    case 'INTERNAL':
    default:
      return "We couldn't complete your request right now. Please try again.";
  }
}

/**
 * Fetch service health status.
 */
export async function getHealth(): Promise<HealthResponse> {
  const response = await fetch('/api/health', {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    let errorMessage = `Server error (${response.status})`;
    try {
      const data = (await response.json()) as ApiErrorEnvelope;
      if (data?.error?.message) {
        errorMessage = data.error.message;
      }
    } catch {
      // Fallback to generic message
    }
    throw new Error(errorMessage);
  }

  return (await response.json()) as HealthResponse;
}

/**
 * Submit shop inventory for deterministic triage and Gemini promo generation.
 */
export async function postTriage(payload: TriageRequest): Promise<TriageResponse> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch('/api/triage', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!response.ok) {
      let code = response.status === 429 ? 'RATE_LIMITED' : 'INTERNAL';
      let serverMsg: string | undefined;
      let fields: Record<string, string> | undefined;
      const retryAfter = response.headers.get('Retry-After') ?? undefined;

      try {
        const envelope = (await response.json()) as ApiErrorEnvelope;
        if (envelope?.error) {
          code = envelope.error.code || code;
          serverMsg = envelope.error.message;
          fields = envelope.error.fields;
        }
      } catch {
        // Ignore JSON parse failures on error responses
      }

      const friendlyMessage = mapErrorMessage(code, serverMsg, retryAfter);
      throw new TriageApiError(code, friendlyMessage, response.status, fields, retryAfter);
    }

    return (await response.json()) as TriageResponse;
  } catch (err: unknown) {
    if (err instanceof TriageApiError) {
      throw err;
    }
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new TriageApiError('TIMEOUT', mapErrorMessage('TIMEOUT'), 504);
    }
    throw new TriageApiError('NETWORK_ERROR', mapErrorMessage('NETWORK_ERROR'), 0);
  } finally {
    clearTimeout(timeoutId);
  }
}
