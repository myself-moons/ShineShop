// @vitest-environment happy-dom
import { describe, it, expect, vi } from 'vitest';
import { renderTriageResults } from '../src/ui/results';
import type { TriageResponse } from '../src/api';

describe('Results Safe DOM Renderer', () => {
  it('renders triage items and escapes potential XSS HTML payloads', () => {
    const container = document.createElement('section');
    document.body.appendChild(container);
    const announceSpy = vi.fn();

    const maliciousPayload: TriageResponse = {
      summary: {
        total_items: 1,
        urgent_clearance_count: 1,
        dead_stock_count: 0,
        restock_alert_count: 0,
        healthy_count: 0,
      },
      triage_items: [
        {
          name: '<script>window.__xss=true</script>Sourdough',
          status: 'URGENT_CLEARANCE',
          recommended_discount_pct: 40,
          action_advice: '<img src=x onerror=alert(1)>Sell today!',
        },
      ],
      promotions: {
        whatsapp_message: '<b>Special</b> <script>alert(1)</script> Grab 40% off!',
        instore_chalkboard: 'TODAY ONLY: 40% OFF <svg onload=alert(1)>',
        bundle_suggestion: 'Pair with butter',
      },
      meta: {
        model: 'gemini-flash-lite-latest',
        cached: false,
        latency_ms: 120,
      },
    };

    renderTriageResults(container, maliciousPayload, announceSpy, true);

    // Ensure zero script, img, or svg elements were injected into the DOM
    expect(container.querySelectorAll('script').length).toBe(0);
    expect(container.querySelectorAll('img').length).toBe(0);
    expect(container.querySelectorAll('svg').length).toBe(0);

    // Ensure literal text is preserved safely
    expect(container.textContent).toContain('<script>window.__xss=true</script>Sourdough');
    expect(container.textContent).toContain('<b>Special</b> <script>alert(1)</script>');

    // Ensure accessibility heading is rendered and focusable
    const heading = container.querySelector('#results-heading') as HTMLElement;
    expect(heading).not.toBeNull();
    expect(heading.tabIndex).toBe(-1);
    expect(document.activeElement).toBe(heading);
  });
});
