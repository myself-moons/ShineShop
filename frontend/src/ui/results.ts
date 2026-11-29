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

  const valueEl = createElementWithText('span', String(count), 'kpi-value');
  const labelEl = createElementWithText('span', label, 'kpi-label');

  card.appendChild(valueEl);
  card.appendChild(labelEl);
  return card;
}

function createTriageRow(item: TriageItemResult): HTMLTableRowElement {
  const tr = document.createElement('tr');

  const nameTd = createElementWithText('td', item.name, 'cell-item-name');

  const statusTd = document.createElement('td');
  const display = STATUS_DISPLAY_MAP[item.status] ?? {
    label: item.status,
    badgeClass: 'badge-healthy',
  };
  const badge = createElementWithText('span', display.label, `status-badge ${display.badgeClass}`);
  statusTd.appendChild(badge);

  const discountText =
    item.recommended_discount_pct > 0 ? `${item.recommended_discount_pct}% OFF` : '—';
  const discountTd = createElementWithText('td', discountText, 'cell-discount');

  const adviceTd = createElementWithText('td', item.action_advice, 'cell-advice');

  tr.appendChild(nameTd);
  tr.appendChild(statusTd);
  tr.appendChild(discountTd);
  tr.appendChild(adviceTd);

  return tr;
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

  const heading = createElementWithText('h3', title, 'promo-card-title');
  const copyBtn = createElementWithText('button', copyLabel, 'btn btn-secondary btn-sm');
  copyBtn.type = 'button';

  copyBtn.addEventListener('click', async () => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(content);
      }
      const original = copyLabel;
      copyBtn.textContent = 'Copied!';
      onCopyStatus(`${title} copied to clipboard.`);
      setTimeout(() => {
        copyBtn.textContent = original;
      }, 2000);
    } catch {
      onCopyStatus('Could not copy automatically. Please select and copy the text manually.');
    }
  });

  header.appendChild(heading);
  header.appendChild(copyBtn);

  const body = createElementWithText('pre', content, 'promo-copy-text');

  card.appendChild(header);
  card.appendChild(body);
  return card;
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

  const metaLine = createElementWithText(
    'p',
    `Analyzed ${data.summary.total_items} items using ${data.meta.model} (${data.meta.latency_ms} ms${data.meta.cached ? ', cached' : ''}).`,
    'results-meta'
  );
  container.appendChild(metaLine);

  // 1. Summary KPI Grid
  const kpiGrid = document.createElement('div');
  kpiGrid.className = 'kpi-grid';
  kpiGrid.appendChild(createKpiCard('Urgent Clearance', data.summary.urgent_clearance_count, 'kpi-urgent'));
  kpiGrid.appendChild(createKpiCard('Dead Stock', data.summary.dead_stock_count, 'kpi-dead'));
  kpiGrid.appendChild(createKpiCard('Restock Alerts', data.summary.restock_alert_count, 'kpi-restock'));
  kpiGrid.appendChild(createKpiCard('Healthy Stock', data.summary.healthy_count, 'kpi-healthy'));
  container.appendChild(kpiGrid);

  // 2. Ready-to-Share Promotions Section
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

  // 3. Triage Breakdown Table
  const tableTitle = createElementWithText('h3', 'Item-by-Item Stock Triage', 'subsection-heading');
  container.appendChild(tableTitle);

  const tableWrapper = document.createElement('div');
  tableWrapper.className = 'table-responsive';

  const table = document.createElement('table');
  table.className = 'triage-table';

  const caption = createElementWithText(
    'caption',
    'Deterministic stock triage classifications and recommended actions',
    'sr-only'
  );
  table.appendChild(caption);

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
  for (const item of data.triage_items) {
    tbody.appendChild(createTriageRow(item));
  }
  table.appendChild(tbody);

  tableWrapper.appendChild(table);
  container.appendChild(tableWrapper);

  if (focusHeading) {
    heading.focus();
  }
}
