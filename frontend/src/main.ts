/**
 * Main application orchestration for ShineShop.
 */
import { getHealth, postTriage, TriageApiError } from './api';
import { setupInventoryForm } from './ui/form';
import { renderTriageResults } from './ui/results';
import { setupTheme } from './ui/theme';

function initApp(): void {
  const themeToggleBtn = document.getElementById('theme-toggle') as HTMLButtonElement | null;
  const formEl = document.getElementById('triage-form') as HTMLFormElement | null;
  const itemsContainer = document.getElementById('items-container');
  const presetsContainer = document.getElementById('presets-container');
  const addItemBtn = document.getElementById('add-item-btn') as HTMLButtonElement | null;
  const inlineErrorEl = document.getElementById('form-inline-error');
  const submitBtn = document.getElementById('submit-btn') as HTMLButtonElement | null;
  const srAnnouncerEl = document.getElementById('sr-announcer');
  const liveStatusEl = document.getElementById('live-status');
  const errorBannerEl = document.getElementById('error-banner');
  const resultsSectionEl = document.getElementById('results-section');
  const healthFooterEl = document.getElementById('system-health-text');

  if (
    !formEl ||
    !itemsContainer ||
    !presetsContainer ||
    !addItemBtn ||
    !inlineErrorEl ||
    !submitBtn ||
    !liveStatusEl ||
    !errorBannerEl ||
    !resultsSectionEl
  ) {
    return;
  }

  function announceSrOnly(message: string): void {
    if (srAnnouncerEl) {
      srAnnouncerEl.textContent = message;
    }
  }

  function announceStatus(message: string): void {
    liveStatusEl!.textContent = message;
    liveStatusEl!.hidden = !message;
  }

  function showErrorBanner(message: string): void {
    errorBannerEl!.textContent = message;
    errorBannerEl!.hidden = false;
  }

  function clearErrorBanner(): void {
    errorBannerEl!.textContent = '';
    errorBannerEl!.hidden = true;
  }

  if (themeToggleBtn) {
    setupTheme(themeToggleBtn, announceSrOnly);
  }

  const formController = setupInventoryForm(
    formEl,
    itemsContainer,
    presetsContainer,
    addItemBtn,
    inlineErrorEl,
    announceSrOnly
  );

  formEl.addEventListener('submit', async (event: SubmitEvent) => {
    event.preventDefault();
    clearErrorBanner();

    const payload = formController.collectAndValidate();
    if (!payload) {
      return;
    }

    const originalBtnText = submitBtn.textContent || 'Triage Stock & Generate Promos';
    submitBtn.disabled = true;
    submitBtn.textContent = 'Analyzing & Crafting Promos…';
    announceStatus('Working… Analyzing inventory and generating neighborhood promotions.');

    try {
      const result = await postTriage(payload);
      announceStatus('Triage and promotions ready.');
      renderTriageResults(resultsSectionEl, result, announceSrOnly, true);
    } catch (err: unknown) {
      announceStatus('');
      if (err instanceof TriageApiError) {
        if (err.code === 'VALIDATION_ERROR' && err.fields) {
          const firstFieldMsg = Object.values(err.fields)[0];
          formController.showInlineError(firstFieldMsg || err.message);
        } else {
          showErrorBanner(err.message);
        }
      } else {
        showErrorBanner("We couldn't generate promotions right now. Please try again.");
      }
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = originalBtnText;
    }
  });

  // Subtle background health verification
  if (healthFooterEl) {
    getHealth()
      .then((h) => {
        healthFooterEl.textContent = `${h.service} v${h.version} • System Online • Public, accessible & zero-login`;
      })
      .catch(() => {
        // Leave default footer copy quietly if offline
      });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
