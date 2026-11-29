/**
 * Frontend initialization and status checking.
 */
import { getHealth } from './api';

async function init() {
  const statusEl = document.getElementById('service-status');
  if (!statusEl) return;

  try {
    const health = await getHealth();
    statusEl.textContent = `✓ System Online • ${health.service} v${health.version} (${health.status.toUpperCase()})`;
    statusEl.classList.remove('error');
    statusEl.classList.add('ready');
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown connection error';
    statusEl.textContent = `⚠ Connection Failed: ${message}`;
    statusEl.classList.remove('ready');
    statusEl.classList.add('error');
  }
}

// Run when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
