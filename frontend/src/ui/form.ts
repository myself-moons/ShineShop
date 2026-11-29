/**
 * Inventory input form management, presets, and accessible inline validation.
 */
import type {
  InventoryItemInput,
  PromoTone,
  StoreType,
  TriageRequest,
} from '../api';
import { STORE_PRESETS, type StorePreset } from '../presets';

let rowIdCounter = 0;

function nextRowId(): number {
  rowIdCounter += 1;
  return rowIdCounter;
}

function createFieldWrapper(
  labelText: string,
  inputEl: HTMLElement,
  inputId: string,
  wrapperClass = 'field-group'
): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.className = wrapperClass;

  const label = document.createElement('label');
  label.htmlFor = inputId;
  label.textContent = labelText;

  wrapper.appendChild(label);
  wrapper.appendChild(inputEl);
  return wrapper;
}

/**
 * Create a single accessible inventory item row inside the form.
 */
export function createInventoryRowElement(
  initial?: Partial<InventoryItemInput>,
  onRemove?: (rowEl: HTMLElement) => void
): HTMLElement {
  const idNum = nextRowId();
  const row = document.createElement('fieldset');
  row.className = 'inventory-row';

  const legend = document.createElement('legend');
  legend.className = 'sr-only';
  legend.textContent = `Inventory Item ${idNum}`;
  row.appendChild(legend);

  const grid = document.createElement('div');
  grid.className = 'row-grid';

  // Item Name
  const nameId = `item-name-${idNum}`;
  const nameInput = document.createElement('input');
  nameInput.type = 'text';
  nameInput.id = nameId;
  nameInput.name = 'item_name';
  nameInput.required = true;
  nameInput.maxLength = 80;
  nameInput.placeholder = 'e.g. Artisan Sourdough Loaf';
  nameInput.value = initial?.name ?? '';
  grid.appendChild(createFieldWrapper('Item Name *', nameInput, nameId, 'field-group field-name'));

  // Quantity
  const qtyId = `item-qty-${idNum}`;
  const qtyInput = document.createElement('input');
  qtyInput.type = 'number';
  qtyInput.id = qtyId;
  qtyInput.name = 'quantity';
  qtyInput.required = true;
  qtyInput.min = '0';
  qtyInput.max = '100000';
  qtyInput.value = initial?.quantity !== undefined ? String(initial.quantity) : '10';
  grid.appendChild(createFieldWrapper('Qty *', qtyInput, qtyId, 'field-group field-num'));

  // Original Price
  const priceId = `item-price-${idNum}`;
  const priceInput = document.createElement('input');
  priceInput.type = 'number';
  priceInput.id = priceId;
  priceInput.name = 'original_price';
  priceInput.required = true;
  priceInput.min = '1';
  priceInput.step = '0.5';
  priceInput.value =
    initial?.original_price !== undefined ? String(initial.original_price) : '100';
  grid.appendChild(createFieldWrapper('Price (₹) *', priceInput, priceId, 'field-group field-num'));

  // Days Until Expiry (optional)
  const expiryId = `item-expiry-${idNum}`;
  const expiryInput = document.createElement('input');
  expiryInput.type = 'number';
  expiryInput.id = expiryId;
  expiryInput.name = 'days_until_expiry';
  expiryInput.min = '0';
  expiryInput.max = '3650';
  expiryInput.placeholder = 'Optional';
  expiryInput.value =
    initial?.days_until_expiry !== null && initial?.days_until_expiry !== undefined
      ? String(initial.days_until_expiry)
      : '';
  grid.appendChild(createFieldWrapper('Days to Expiry', expiryInput, expiryId, 'field-group field-num'));

  // Days Idle
  const idleId = `item-idle-${idNum}`;
  const idleInput = document.createElement('input');
  idleInput.type = 'number';
  idleInput.id = idleId;
  idleInput.name = 'days_idle';
  idleInput.min = '0';
  idleInput.max = '3650';
  idleInput.value = initial?.days_idle !== undefined ? String(initial.days_idle) : '0';
  grid.appendChild(createFieldWrapper('Days Idle', idleInput, idleId, 'field-group field-num'));

  // Fast-Moving checkbox
  const fastId = `item-fast-${idNum}`;
  const fastWrapper = document.createElement('div');
  fastWrapper.className = 'field-group field-check';
  const fastLabel = document.createElement('label');
  fastLabel.htmlFor = fastId;
  fastLabel.className = 'checkbox-label';
  const fastInput = document.createElement('input');
  fastInput.type = 'checkbox';
  fastInput.id = fastId;
  fastInput.name = 'is_fast_moving';
  fastInput.checked = Boolean(initial?.is_fast_moving);
  const fastSpan = document.createElement('span');
  fastSpan.textContent = 'Fast-moving';
  fastLabel.appendChild(fastInput);
  fastLabel.appendChild(fastSpan);
  fastWrapper.appendChild(fastLabel);
  grid.appendChild(fastWrapper);

  // Remove button
  const actionWrapper = document.createElement('div');
  actionWrapper.className = 'field-group field-remove';
  const removeBtn = document.createElement('button');
  removeBtn.type = 'button';
  removeBtn.className = 'btn btn-danger-outline btn-sm';
  removeBtn.textContent = 'Remove';
  removeBtn.setAttribute('aria-label', `Remove inventory item ${idNum}`);
  removeBtn.addEventListener('click', () => {
    if (onRemove) {
      onRemove(row);
    }
  });
  actionWrapper.appendChild(removeBtn);
  grid.appendChild(actionWrapper);

  row.appendChild(grid);
  return row;
}

export interface FormController {
  applyPreset: (preset: StorePreset) => void;
  collectAndValidate: () => TriageRequest | null;
  clearInlineError: () => void;
  showInlineError: (message: string, targetInput?: HTMLElement) => void;
}

/**
 * Initialize and wire up the interactive inventory form.
 */
export function setupInventoryForm(
  formEl: HTMLFormElement,
  itemsContainer: HTMLElement,
  presetsContainer: HTMLElement,
  addItemBtn: HTMLButtonElement,
  inlineErrorEl: HTMLElement,
  announce: (msg: string) => void
): FormController {
  const storeNameInput = formEl.querySelector<HTMLInputElement>('#store-name')!;
  const storeTypeSelect = formEl.querySelector<HTMLSelectElement>('#store-type')!;
  const audienceInput = formEl.querySelector<HTMLInputElement>('#target-audience')!;
  const toneSelect = formEl.querySelector<HTMLSelectElement>('#promo-tone')!;

  function handleRemoveRow(rowEl: HTMLElement): void {
    const rows = itemsContainer.querySelectorAll('.inventory-row');
    if (rows.length <= 1) {
      showInlineError('At least one inventory item is required.');
      return;
    }
    rowEl.remove();
    announce('Removed inventory item.');
  }

  function clearInlineError(): void {
    inlineErrorEl.textContent = '';
    inlineErrorEl.hidden = true;
    const invalidInputs = formEl.querySelectorAll('[aria-invalid="true"]');
    invalidInputs.forEach((el) => {
      el.removeAttribute('aria-invalid');
      el.removeAttribute('aria-describedby');
    });
  }

  function showInlineError(message: string, targetInput?: HTMLElement): void {
    inlineErrorEl.textContent = message;
    inlineErrorEl.hidden = false;
    if (targetInput) {
      targetInput.setAttribute('aria-invalid', 'true');
      targetInput.setAttribute('aria-describedby', inlineErrorEl.id);
      targetInput.focus();
    }
  }

  function applyPreset(preset: StorePreset): void {
    clearInlineError();
    storeNameInput.value = preset.data.store_name;
    storeTypeSelect.value = preset.data.store_type;
    audienceInput.value = preset.data.target_audience;
    toneSelect.value = preset.data.promo_tone;

    itemsContainer.replaceChildren();
    for (const item of preset.data.items) {
      itemsContainer.appendChild(createInventoryRowElement(item, handleRemoveRow));
    }
    announce(`Loaded ${preset.label} sample inventory (${preset.data.items.length} items).`);
  }

  // Render 1-click preset buttons
  presetsContainer.replaceChildren();
  for (const preset of STORE_PRESETS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-outline btn-sm preset-btn';
    btn.textContent = preset.label;
    btn.addEventListener('click', () => applyPreset(preset));
    presetsContainer.appendChild(btn);
  }

  // Wire Add Item button
  addItemBtn.addEventListener('click', () => {
    clearInlineError();
    const count = itemsContainer.querySelectorAll('.inventory-row').length;
    if (count >= 20) {
      showInlineError('Maximum of 20 items per batch reached.');
      return;
    }
    const newRow = createInventoryRowElement(undefined, handleRemoveRow);
    itemsContainer.appendChild(newRow);
    const nameInput = newRow.querySelector<HTMLInputElement>('input[name="item_name"]');
    nameInput?.focus();
    announce('Added a new inventory item row.');
  });

  // Load first preset by default so the landing page is immediately demo-ready
  applyPreset(STORE_PRESETS[0]);

  function collectAndValidate(): TriageRequest | null {
    clearInlineError();

    const storeName = storeNameInput.value.trim();
    if (!storeName) {
      showInlineError('Please enter your shop name.', storeNameInput);
      return null;
    }

    const audience = audienceInput.value.trim() || 'Neighborhood families and regulars';
    const rows = Array.from(itemsContainer.querySelectorAll<HTMLElement>('.inventory-row'));

    if (rows.length === 0) {
      showInlineError('Please add at least one inventory item.');
      return null;
    }

    const items: InventoryItemInput[] = [];
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const nameInput = row.querySelector<HTMLInputElement>('input[name="item_name"]')!;
      const qtyInput = row.querySelector<HTMLInputElement>('input[name="quantity"]')!;
      const priceInput = row.querySelector<HTMLInputElement>('input[name="original_price"]')!;
      const expiryInput = row.querySelector<HTMLInputElement>('input[name="days_until_expiry"]')!;
      const idleInput = row.querySelector<HTMLInputElement>('input[name="days_idle"]')!;
      const fastInput = row.querySelector<HTMLInputElement>('input[name="is_fast_moving"]')!;

      const itemName = nameInput.value.trim();
      if (!itemName) {
        showInlineError(`Item #${i + 1}: Name is required.`, nameInput);
        return null;
      }

      const quantity = Number(qtyInput.value);
      if (!Number.isInteger(quantity) || quantity < 0 || quantity > 100000) {
        showInlineError(`Item "${itemName}": Quantity must be a whole number (0-100,000).`, qtyInput);
        return null;
      }

      const price = Number(priceInput.value);
      if (Number.isNaN(price) || price <= 0 || price > 1000000) {
        showInlineError(`Item "${itemName}": Price must be greater than 0.`, priceInput);
        return null;
      }

      let daysUntilExpiry: number | null = null;
      if (expiryInput.value.trim() !== '') {
        const exp = Number(expiryInput.value);
        if (!Number.isInteger(exp) || exp < 0 || exp > 3650) {
          showInlineError(
            `Item "${itemName}": Days to expiry must be a whole number (0-3650).`,
            expiryInput
          );
          return null;
        }
        daysUntilExpiry = exp;
      }

      const daysIdle = Number(idleInput.value || '0');
      if (!Number.isInteger(daysIdle) || daysIdle < 0 || daysIdle > 3650) {
        showInlineError(
          `Item "${itemName}": Days idle must be a whole number (0-3650).`,
          idleInput
        );
        return null;
      }

      items.push({
        name: itemName,
        quantity,
        days_until_expiry: daysUntilExpiry,
        original_price: price,
        is_fast_moving: fastInput.checked,
        days_idle: daysIdle,
      });
    }

    return {
      store_name: storeName,
      store_type: storeTypeSelect.value as StoreType,
      target_audience: audience,
      promo_tone: toneSelect.value as PromoTone,
      items,
    };
  }

  return {
    applyPreset,
    collectAndValidate,
    clearInlineError,
    showInlineError,
  };
}
