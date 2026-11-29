import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getHealth } from '../src/api';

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

  it('handles server errors gracefully', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({
        error: {
          code: 'INTERNAL',
          message: 'Internal server error occurred',
        },
      }),
    });

    await expect(getHealth()).rejects.toThrow('Internal server error occurred');
  });
});
