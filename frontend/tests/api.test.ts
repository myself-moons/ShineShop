import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getHealth, postTriage, TriageApiError, type TriageRequest } from '../src/api';

const sampleRequest: TriageRequest = {
  store_name: 'Bakehouse Corner',
  store_type: 'bakery',
  target_audience: 'Neighborhood families',
  promo_tone: 'urgent_clearance',
  items: [
    {
      name: 'Artisan Sourdough',
      quantity: 5,
      days_until_expiry: 1,
      original_price: 150,
      is_fast_moving: false,
      days_idle: 1,
    },
  ],
};

describe('API Client', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('fetches health check successfully', async () => {
    const mockHealth = {
      status: 'ok',
      version: '1.0.0',
      service: 'ShineShop',
    };

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockHealth,
    });

    const result = await getHealth();
    expect(result).toEqual(mockHealth);
    expect(fetch).toHaveBeenCalledWith('/api/health', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
  });

  it('submits triage request and returns structured response', async () => {
    const mockResponse = {
      summary: {
        total_items: 1,
        urgent_clearance_count: 1,
        dead_stock_count: 0,
        restock_alert_count: 0,
        healthy_count: 0,
      },
      triage_items: [
        {
          name: 'Artisan Sourdough',
          status: 'URGENT_CLEARANCE',
          recommended_discount_pct: 40,
          action_advice: 'Launch 40% flash clearance today.',
        },
      ],
      promotions: {
        whatsapp_message: 'Fresh Sourdough 40% OFF today!',
        instore_chalkboard: 'TODAY ONLY: Sourdough 40% OFF!',
        bundle_suggestion: 'Pair sourdough with butter.',
      },
      meta: {
        model: 'gemini-flash-lite-latest',
        cached: false,
        latency_ms: 420,
      },
    };

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockResponse,
    });

    const result = await postTriage(sampleRequest);
    expect(result).toEqual(mockResponse);
  });

  it('maps 429 RATE_LIMITED with Retry-After header', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
      headers: new Headers({ 'Retry-After': '30' }),
      json: async () => ({
        error: {
          code: 'RATE_LIMITED',
          message: 'Rate limit exceeded.',
        },
      }),
    });

    await expect(postTriage(sampleRequest)).rejects.toMatchObject({
      code: 'RATE_LIMITED',
      status: 429,
      message: expect.stringContaining('30 seconds'),
    });
  });

  it('maps 502 UPSTREAM_ERROR to friendly message', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 502,
      headers: new Headers(),
      json: async () => ({
        error: {
          code: 'UPSTREAM_ERROR',
          message: 'Internal Gemini details should not leak',
        },
      }),
    });

    try {
      await postTriage(sampleRequest);
      expect.unreachable('Expected TriageApiError');
    } catch (err) {
      expect(err).toBeInstanceOf(TriageApiError);
      const apiErr = err as TriageApiError;
      expect(apiErr.code).toBe('UPSTREAM_ERROR');
      expect(apiErr.message).toContain("couldn't generate promotions right now");
    }
  });

  it('maps 422 VALIDATION_ERROR and preserves field messages', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 422,
      headers: new Headers(),
      json: async () => ({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid payload',
          fields: { store_name: 'Shop name is required' },
        },
      }),
    });

    await expect(postTriage(sampleRequest)).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      fields: { store_name: 'Shop name is required' },
    });
  });
});
