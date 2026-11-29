/**
 * Safe, accessible DOM renderer for stock triage results and promotional copy.
 * All dynamic strings are rendered exclusively via textContent (zero innerHTML).
 */
import type { TriageItemResult, TriageResponse, TriageStatus } from '../api';

interface StatusDisplay {
  label: string;
  badgeClass: string;
}

const STATUS_DISPLAY_MAP: Record<TriageStatus, StatusDisplay> = {
  URGENT_CLEARANCE: { label: 'Urgent Clearance', badgeClass: 'badge-urgent' },
  DEAD_STOCK: { label: 'Dead Stock', badgeClass: 'badge-dead' },
  RESTOCK_ALERT: { label: 'Restock Alert', badgeClass: 'badge-restock' },
  HEALTHY: { label: 'Healthy Stock', badgeClass: 'badge-healthy' },
};

function createElementWithText<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  text: string,
  className?: string
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  el.textContent = text;
  if (className) {
    el.className = className;
  }
  return el;
}

function createKpiCard(label: string, count: number, modifierClass: string): HTMLElement {
  const card = document.createElement('div');
  card.className = `kpi-card ${modifierClass}`;
  card.appendChild(createElementWithText('span', String(count), 'kpi-value'));
  card.appendChild(createElementWithText('span', label, 'kpi-label'));
  return card;
}

function createTriageRow(item: TriageItemResult): HTMLTableRowElement {
  const tr = document.createElement('tr');
  const display = STATUS_DISPLAY_MAP[item.status] ?? {
    label: item.status,
    badgeClass: 'badge-healthy',
  };

  const statusTd = document.createElement('td');
  statusTd.appendChild(createElementWithText('span', display.label, `status-badge ${display.badgeClass}`));

  const discountText =
    item.recommended_discount_pct > 0 ? `${item.recommended_discount_pct}% OFF` : '—';

  tr.appendChild(createElementWithText('td', item.name, 'cell-item-name'));
  tr.appendChild(statusTd);
  tr.appendChild(createElementWithText('td', discountText, 'cell-discount'));
  tr.appendChild(createElementWithText('td', item.action_advice, 'cell-advice'));
  return tr;
}

async function copyTextToClipboard(
  title: string,
  content: string,
  copyBtn: HTMLButtonElement,
  originalLabel: string,
  onCopyStatus: (msg: string) => void
): Promise<void> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(content);
    }
    copyBtn.textContent = 'Copied!';
    onCopyStatus(`${title} copied to clipboard.`);
    setTimeout(() => {
      copyBtn.textContent = originalLabel;
    }, 2000);
  } catch {
    onCopyStatus('Could not copy automatically. Please select and copy the text manually.');
  }
}

function createPromoCard(
  title: string,
  content: string,
  copyLabel: string,
  onCopyStatus: (msg: string) => void,
  variantClass: string
): HTMLElement {
  const card = document.createElement('article');
  card.className = `promo-card ${variantClass}`;

  const header = document.createElement('div');
  header.className = 'promo-card-header';

  const copyBtn = createElementWithText('button', copyLabel, 'btn btn-secondary btn-sm');
  copyBtn.type = 'button';
  copyBtn.addEventListener('click', () => {
    void copyTextToClipboard(title, content, copyBtn, copyLabel, onCopyStatus);
  });

  header.appendChild(createElementWithText('h3', title, 'promo-card-title'));
  header.appendChild(copyBtn);

  card.appendChild(header);
  card.appendChild(createElementWithText('pre', content, 'promo-copy-text'));
  return card;
}

function buildTriageTable(items: TriageItemResult[]): HTMLElement {
  const tableWrapper = document.createElement('div');
  tableWrapper.className = 'table-responsive';

  const table = document.createElement('table');
  table.className = 'triage-table';

  table.appendChild(
    createElementWithText(
      'caption',
      'Deterministic stock triage classifications and recommended actions',
      'sr-only'
    )
  );

  const thead = document.createElement('thead');
  const headerRow = document.createElement('tr');
  for (const colTitle of ['Item', 'Triage Status', 'Discount', 'Recommended Action']) {
    const th = createElementWithText('th', colTitle);
    th.scope = 'col';
    headerRow.appendChild(th);
  }
  thead.appendChild(headerRow);
  table.appendChild(thead);

  const tbody = document.createElement('tbody');
  for (const item of items) {
    tbody.appendChild(createTriageRow(item));
  }
  table.appendChild(tbody);

  tableWrapper.appendChild(table);
  return tableWrapper;
}

/**
 * Render triage summary, action table, and promotion cards into the target container.
 */
export function renderTriageResults(
  container: HTMLElement,
  data: TriageResponse,
  announceCopy: (msg: string) => void,
  focusHeading = true
): void {
  container.replaceChildren();
  container.hidden = false;

  const heading = createElementWithText('h2', 'Stock Triage & Hyperlocal Promotions', 'section-heading');
  heading.id = 'results-heading';
  heading.tabIndex = -1;
  container.appendChild(heading);

  const cachedLabel = data.meta.cached ? ', cached' : '';
  container.appendChild(
    createElementWithText(
      'p',
      `Analyzed ${data.summary.total_items} items using ${data.meta.model} (${data.meta.latency_ms} ms${cachedLabel}).`,
      'results-meta'
    )
  );

  const kpiGrid = document.createElement('div');
  kpiGrid.className = 'kpi-grid';
  kpiGrid.appendChild(createKpiCard('Urgent Clearance', data.summary.urgent_clearance_count, 'kpi-urgent'));
  kpiGrid.appendChild(createKpiCard('Dead Stock', data.summary.dead_stock_count, 'kpi-dead'));
  kpiGrid.appendChild(createKpiCard('Restock Alerts', data.summary.restock_alert_count, 'kpi-restock'));
  kpiGrid.appendChild(createKpiCard('Healthy Stock', data.summary.healthy_count, 'kpi-healthy'));
  container.appendChild(kpiGrid);

  const promoSection = document.createElement('div');
  promoSection.className = 'promo-grid';
  promoSection.appendChild(
    createPromoCard(
      'WhatsApp Neighborhood Broadcast',
      data.promotions.whatsapp_message,
      'Copy WhatsApp Message',
      announceCopy,
      'promo-whatsapp'
    )
  );

  const sideColumn = document.createElement('div');
  sideColumn.className = 'promo-side-stack';
  sideColumn.appendChild(
    createPromoCard(
      'In-Store Chalkboard / Counter Sign',
      data.promotions.instore_chalkboard,
      'Copy Sign Text',
      announceCopy,
      'promo-chalkboard'
    )
  );
  sideColumn.appendChild(
    createPromoCard(
      'Suggested Combo / Bundle Deal',
      data.promotions.bundle_suggestion,
      'Copy Bundle Idea',
      announceCopy,
      'promo-bundle'
    )
  );
  promoSection.appendChild(sideColumn);
  container.appendChild(promoSection);

  container.appendChild(createElementWithText('h3', 'Item-by-Item Stock Triage', 'subsection-heading'));
  container.appendChild(buildTriageTable(data.triage_items));

  if (focusHeading) {
    heading.focus();
  }
}
