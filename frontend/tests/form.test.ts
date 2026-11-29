// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setupInventoryForm } from '../src/ui/form';

function setupDom() {
  document.body.innerHTML = `
    <form id="triage-form">
      <input type="text" id="store-name" name="store_name" />
      <select id="store-type" name="store_type">
        <option value="grocery">Grocery</option>
        <option value="bakery">Bakery</option>
        <option value="pharmacy">Pharmacy</option>
      </select>
      <input type="text" id="target-audience" name="target_audience" />
      <select id="promo-tone" name="promo_tone">
        <option value="urgent_clearance">Urgent</option>
        <option value="friendly_neighborhood">Friendly</option>
        <option value="festive_flash">Festive</option>
      </select>
      <div id="presets-container"></div>
      <div id="items-container"></div>
      <button type="button" id="add-item-btn">+ Add Item</button>
      <div id="form-inline-error" hidden></div>
    </form>
  `;

  return {
    formEl: document.getElementById('triage-form') as HTMLFormElement,
    itemsContainer: document.getElementById('items-container')!,
    presetsContainer: document.getElementById('presets-container')!,
    addItemBtn: document.getElementById('add-item-btn') as HTMLButtonElement,
    inlineErrorEl: document.getElementById('form-inline-error')!,
    announceSpy: vi.fn(),
  };
}

describe('Inventory Form Controller', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('loads default preset on setup and renders preset buttons', () => {
    const dom = setupDom();
    const controller = setupInventoryForm(
      dom.formEl,
      dom.itemsContainer,
      dom.presetsContainer,
      dom.addItemBtn,
      dom.inlineErrorEl,
      dom.announceSpy
    );

    const presetButtons = dom.presetsContainer.querySelectorAll('button');
    expect(presetButtons.length).toBe(3);

    const payload = controller.collectAndValidate();
    expect(payload).not.toBeNull();
    expect(payload?.store_name).toBe('Bakehouse Corner');
    expect(payload?.items.length).toBe(4);
  });

  it('validates blank shop name and sets aria-invalid and aria-describedby', () => {
    const dom = setupDom();
    const controller = setupInventoryForm(
      dom.formEl,
      dom.itemsContainer,
      dom.presetsContainer,
      dom.addItemBtn,
      dom.inlineErrorEl,
      dom.announceSpy
    );

    const storeInput = document.getElementById('store-name') as HTMLInputElement;
    storeInput.value = '   ';

    const payload = controller.collectAndValidate();
    expect(payload).toBeNull();
    expect(dom.inlineErrorEl.hidden).toBe(false);
    expect(dom.inlineErrorEl.textContent).toContain('shop name');
    expect(storeInput.getAttribute('aria-invalid')).toBe('true');
    expect(storeInput.getAttribute('aria-describedby')).toBe('form-inline-error');
  });

  it('validates item price and prevents removing the last remaining item', () => {
    const dom = setupDom();
    const controller = setupInventoryForm(
      dom.formEl,
      dom.itemsContainer,
      dom.presetsContainer,
      dom.addItemBtn,
      dom.inlineErrorEl,
      dom.announceSpy
    );

    // Remove until 1 row remains
    while (dom.itemsContainer.querySelectorAll('.inventory-row').length > 1) {
      const btn = dom.itemsContainer.querySelector<HTMLButtonElement>('.btn-danger-outline');
      btn?.click();
    }
    expect(dom.itemsContainer.querySelectorAll('.inventory-row').length).toBe(1);

    // Clicking remove on the last row should fail with inline error
    dom.itemsContainer.querySelector<HTMLButtonElement>('.btn-danger-outline')?.click();
    expect(dom.itemsContainer.querySelectorAll('.inventory-row').length).toBe(1);
    expect(dom.inlineErrorEl.hidden).toBe(false);
    expect(dom.inlineErrorEl.textContent).toContain('At least one inventory item');

    // Invalid price on remaining row triggers validation error
    const priceInput = dom.itemsContainer.querySelector<HTMLInputElement>('input[name="original_price"]')!;
    priceInput.value = '0';
    expect(controller.collectAndValidate()).toBeNull();
    expect(priceInput.getAttribute('aria-invalid')).toBe('true');
  });

  it('allows adding items up to 20 maximum', () => {
    const dom = setupDom();
    setupInventoryForm(
      dom.formEl,
      dom.itemsContainer,
      dom.presetsContainer,
      dom.addItemBtn,
      dom.inlineErrorEl,
      dom.announceSpy
    );

    for (let i = 0; i < 20; i++) {
      dom.addItemBtn.click();
    }

    expect(dom.itemsContainer.querySelectorAll('.inventory-row').length).toBe(20);
    expect(dom.inlineErrorEl.hidden).toBe(false);
    expect(dom.inlineErrorEl.textContent).toContain('Maximum of 20 items');
  });

  it('loads a specific preset when initialPresetId is provided', () => {
    const dom = setupDom();
    const controller = setupInventoryForm(
      dom.formEl,
      dom.itemsContainer,
      dom.presetsContainer,
      dom.addItemBtn,
      dom.inlineErrorEl,
      dom.announceSpy,
      'grocery'
    );

    const payload = controller.collectAndValidate();
    expect(payload).not.toBeNull();
    expect(payload?.store_name).toBe('Sharma Fresh Mart');
    expect(payload?.store_type).toBe('grocery');
  });
});
