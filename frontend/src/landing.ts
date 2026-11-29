/**
 * Landing page entry point (theme toggle + system status).
 */
import { initSharedChrome } from './shared';

function initLanding(): void {
  initSharedChrome();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initLanding);
} else {
  initLanding();
}
