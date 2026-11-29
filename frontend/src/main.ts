/**
 * Assistant page orchestration for ShineShop.
 */
import { postTriage, TriageApiError } from './api';
import { initSharedChrome } from './shared';
import { setupInventoryForm } from './ui/form';
import { renderTriageResults } from './ui/results';

function getPresetFromQuery(): string | undefined {
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('preset') ?? undefined;
  } catch {
    return undefined;
  }
}

function initApp(): void {
  const announceSrOnly = initSharedChrome();

  const formEl = document.getElementById('triage-form') as HTMLFormElement | null;
  const itemsContainer = document.getElementById('items-container');
  const presetsContainer = document.getElementById('presets-container');
  const addItemBtn = document.getElementById('add-item-btn') as HTMLButtonElement | null;
  const inlineErrorEl = document.getElementById('form-inline-error');
  const submitBtn = document.getElementById('submit-btn') as HTMLButtonElement | null;
  const liveStatusEl = document.getElementById('live-status');
  const errorBannerEl = document.getElementById('error-banner');
  const resultsSectionEl = document.getElementById('results-section');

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

  const liveEl = liveStatusEl;
  const errEl = errorBannerEl;

  function announceStatus(message: string): void {
    liveEl.textContent = message;
    liveEl.hidden = !message;
  }

  function showErrorBanner(message: string): void {
    errEl.textContent = message;
    errEl.hidden = false;
  }

  function clearErrorBanner(): void {
    errEl.textContent = '';
    errEl.hidden = true;
  }

  const formController = setupInventoryForm(
    formEl,
    itemsContainer,
    presetsContainer,
    addItemBtn,
    inlineErrorEl,
    announceSrOnly,
    getPresetFromQuery()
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
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
