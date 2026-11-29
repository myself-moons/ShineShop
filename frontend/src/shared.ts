/**
 * Shared header/footer initialization (theme toggle + subtle health check).
 */
import { getHealth } from './api';
import { setupTheme } from './ui/theme';

export function initSharedChrome(): (msg: string) => void {
  const themeToggleBtn = document.getElementById('theme-toggle') as HTMLButtonElement | null;
  const srAnnouncerEl = document.getElementById('sr-announcer');
  const healthFooterEl = document.getElementById('system-health-text');

  function announceSrOnly(message: string): void {
    if (srAnnouncerEl) {
      srAnnouncerEl.textContent = message;
    }
  }

  if (themeToggleBtn) {
    setupTheme(themeToggleBtn, announceSrOnly);
  }

  if (healthFooterEl) {
    getHealth()
      .then((h) => {
        healthFooterEl.textContent = `${h.service} v${h.version} • System Online • Public, accessible & zero-login`;
      })
      .catch(() => {
        // Keep default footer text when offline
      });
  }

  return announceSrOnly;
}
