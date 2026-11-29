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

interface NumberInputOptions {
  id: string;
  name: string;
  label: string;
  min: number;
  max?: number;
  step?: string;
  required?: boolean;
  placeholder?: string;
  value: string;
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

function createNumberField(opts: NumberInputOptions): HTMLElement {
  const input = document.createElement('input');
  input.type = 'number';
  input.id = opts.id;
  input.name = opts.name;
  input.min = String(opts.min);
  if (opts.max !== undefined) {
    input.max = String(opts.max);
  }
  if (opts.step) {
    input.step = opts.step;
  }
  if (opts.required) {
    input.required = true;
  }
  if (opts.placeholder) {
    input.placeholder = opts.placeholder;
  }
  input.value = opts.value;

  return createFieldWrapper(opts.label, input, opts.id, 'field-group field-num');
}

function createFastMovingCheckbox(idNum: number, checked: boolean): HTMLElement {
  const fastId = `item-fast-${idNum}`;
  const wrapper = document.createElement('div');
  wrapper.className = 'field-group field-check';

  const label = document.createElement('label');
  label.htmlFor = fastId;
  label.className = 'checkbox-label';

  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.id = fastId;
  checkbox.name = 'is_fast_moving';
  checkbox.checked = checked;

  const span = document.createElement('span');
  span.textContent = 'Fast-moving';

  label.appendChild(checkbox);
  label.appendChild(span);
  wrapper.appendChild(label);
  return wrapper;
}

function createRemoveButton(
  idNum: number,
  rowEl: HTMLElement,
  onRemove?: (row: HTMLElement) => void
): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.className = 'field-group field-remove';

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn btn-danger-outline btn-sm';
  btn.textContent = 'Remove';
  btn.setAttribute('aria-label', `Remove inventory item ${idNum}`);
  btn.addEventListener('click', () => {
    if (onRemove) {
      onRemove(rowEl);
    }
  });

  wrapper.appendChild(btn);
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

  const numberFields: NumberInputOptions[] = [
    {
      id: `item-qty-${idNum}`,
      name: 'quantity',
      label: 'Qty *',
      min: 0,
      max: 100000,
      required: true,
      value: initial?.quantity !== undefined ? String(initial.quantity) : '10',
    },
    {
      id: `item-price-${idNum}`,
      name: 'original_price',
      label: 'Price (₹) *',
      min: 1,
      step: '0.5',
      required: true,
      value: initial?.original_price !== undefined ? String(initial.original_price) : '100',
    },
    {
      id: `item-expiry-${idNum}`,
      name: 'days_until_expiry',
      label: 'Days to Expiry',
      min: 0,
      max: 3650,
      placeholder: 'Optional',
      value:
        initial?.days_until_expiry !== null && initial?.days_until_expiry !== undefined
          ? String(initial.days_until_expiry)
          : '',
    },
    {
      id: `item-idle-${idNum}`,
      name: 'days_idle',
      label: 'Days Idle',
      min: 0,
      max: 3650,
      value: initial?.days_idle !== undefined ? String(initial.days_idle) : '0',
    },
  ];

  for (const fieldOpts of numberFields) {
    grid.appendChild(createNumberField(fieldOpts));
  }

  grid.appendChild(createFastMovingCheckbox(idNum, Boolean(initial?.is_fast_moving)));
  grid.appendChild(createRemoveButton(idNum, row, onRemove));

  row.appendChild(grid);
  return row;
}

type ErrorReporter = (message: string, targetInput?: HTMLElement) => void;

function parseIntegerField(
  input: HTMLInputElement,
  label: string,
  min: number,
  max: number,
  reportError: ErrorReporter
): number | null {
  const value = Number(input.value);
  if (!Number.isInteger(value) || value < min || value > max) {
    reportError(`${label} must be a whole number (${min.toLocaleString()}-${max.toLocaleString()}).`, input);
    return null;
  }
  return value;
}

function parseInventoryRow(
  row: HTMLElement,
  index: number,
  reportError: ErrorReporter
): InventoryItemInput | null {
  const nameInput = row.querySelector<HTMLInputElement>('input[name="item_name"]');
  const qtyInput = row.querySelector<HTMLInputElement>('input[name="quantity"]');
  const priceInput = row.querySelector<HTMLInputElement>('input[name="original_price"]');
  const expiryInput = row.querySelector<HTMLInputElement>('input[name="days_until_expiry"]');
  const idleInput = row.querySelector<HTMLInputElement>('input[name="days_idle"]');
  const fastInput = row.querySelector<HTMLInputElement>('input[name="is_fast_moving"]');

  if (!nameInput || !qtyInput || !priceInput || !expiryInput || !idleInput || !fastInput) {
    return null;
  }

  const itemName = nameInput.value.trim();
  if (!itemName) {
    reportError(`Item #${index + 1}: Name is required.`, nameInput);
    return null;
  }

  const quantity = parseIntegerField(qtyInput, `Item "${itemName}": Quantity`, 0, 100000, reportError);
  if (quantity === null) {
    return null;
  }

  const price = Number(priceInput.value);
  if (Number.isNaN(price) || price <= 0 || price > 1000000) {
    reportError(`Item "${itemName}": Price must be greater than 0.`, priceInput);
    return null;
  }

  let daysUntilExpiry: number | null = null;
  if (expiryInput.value.trim() !== '') {
    daysUntilExpiry = parseIntegerField(
      expiryInput,
      `Item "${itemName}": Days to expiry`,
      0,
      3650,
      reportError
    );
    if (daysUntilExpiry === null) {
      return null;
    }
  }

  const rawIdle = idleInput.value.trim() || '0';
  idleInput.value = rawIdle;
  const daysIdle = parseIntegerField(idleInput, `Item "${itemName}": Days idle`, 0, 3650, reportError);
  if (daysIdle === null) {
    return null;
  }

  return {
    name: itemName,
    quantity,
    days_until_expiry: daysUntilExpiry,
    original_price: price,
    is_fast_moving: fastInput.checked,
    days_idle: daysIdle,
  };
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
  announce: (msg: string) => void,
  initialPresetId?: string
): FormController {
  const storeNameInput = formEl.querySelector<HTMLInputElement>('#store-name');
  const storeTypeSelect = formEl.querySelector<HTMLSelectElement>('#store-type');
  const audienceInput = formEl.querySelector<HTMLInputElement>('#target-audience');
  const toneSelect = formEl.querySelector<HTMLSelectElement>('#promo-tone');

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

  function handleRemoveRow(rowEl: HTMLElement): void {
    const rows = itemsContainer.querySelectorAll('.inventory-row');
    if (rows.length <= 1) {
      showInlineError('At least one inventory item is required.');
      return;
    }
    rowEl.remove();
    announce('Removed inventory item.');
  }

  function applyPreset(preset: StorePreset): void {
    clearInlineError();
    if (storeNameInput) storeNameInput.value = preset.data.store_name;
    if (storeTypeSelect) storeTypeSelect.value = preset.data.store_type;
    if (audienceInput) audienceInput.value = preset.data.target_audience;
    if (toneSelect) toneSelect.value = preset.data.promo_tone;

    itemsContainer.replaceChildren();
    for (const item of preset.data.items) {
      itemsContainer.appendChild(createInventoryRowElement(item, handleRemoveRow));
    }
    announce(`Loaded ${preset.label} sample inventory (${preset.data.items.length} items).`);
  }

  presetsContainer.replaceChildren();
  for (const preset of STORE_PRESETS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-outline btn-sm preset-btn';
    btn.textContent = preset.label;
    btn.addEventListener('click', () => applyPreset(preset));
    presetsContainer.appendChild(btn);
  }

  addItemBtn.addEventListener('click', () => {
    clearInlineError();
    if (itemsContainer.querySelectorAll('.inventory-row').length >= 20) {
      showInlineError('Maximum of 20 items per batch reached.');
      return;
    }
    const newRow = createInventoryRowElement(undefined, handleRemoveRow);
    itemsContainer.appendChild(newRow);
    newRow.querySelector<HTMLInputElement>('input[name="item_name"]')?.focus();
    announce('Added a new inventory item row.');
  });

  const matchedPreset = STORE_PRESETS.find((p) => p.id === initialPresetId) ?? STORE_PRESETS[0];
  applyPreset(matchedPreset);

  function collectAndValidate(): TriageRequest | null {
    clearInlineError();
    if (!storeNameInput || !storeTypeSelect || !audienceInput || !toneSelect) {
      return null;
    }

    const storeName = storeNameInput.value.trim();
    if (!storeName) {
      showInlineError('Please enter your shop name.', storeNameInput);
      return null;
    }

    const rows = Array.from(itemsContainer.querySelectorAll<HTMLElement>('.inventory-row'));
    if (rows.length === 0) {
      showInlineError('Please add at least one inventory item.');
      return null;
    }

    const items: InventoryItemInput[] = [];
    for (let i = 0; i < rows.length; i += 1) {
      const parsed = parseInventoryRow(rows[i], i, showInlineError);
      if (!parsed) {
        return null;
      }
      items.push(parsed);
    }

    return {
      store_name: storeName,
      store_type: storeTypeSelect.value as StoreType,
      target_audience: audienceInput.value.trim() || 'Neighborhood families and regulars',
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
