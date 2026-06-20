/**
 * Invoice list module — handles the invoice history view.
 */

import { getInvoices, deleteInvoice, updateInvoice } from './storage.js';
import { downloadInvoicePDF } from './pdf.js';

/**
 * Get currency symbol.
 */
function getCurrencySymbol(currency) {
  const symbols = { GBP: '£', EUR: '€', USD: '$' };
  return symbols[currency] || '£';
}

/**
 * Format date for display (dd/mm/yyyy from yyyy-mm-dd).
 */
function formatDisplayDate(dateStr) {
  if (!dateStr) return '-';
  const [y, m, d] = dateStr.split('-');
  if (!y || !m || !d) return dateStr;
  return `${d}/${m}/${y}`;
}

/**
 * Initialise the invoice history view.
 */
export function initInvoiceHistory() {
  setupStatusFilter();
  setupExportCsv();
  renderHistory();
}

/**
 * Render the invoice history table.
 */
export function renderHistory() {
  const tbody = document.getElementById('historyBody');
  const emptyState = document.getElementById('emptyHistory');
  const table = document.getElementById('historyTable');

  const filterValue = document.getElementById('statusFilter')?.value || 'all';
  let invoices = getInvoices();

  if (filterValue !== 'all') {
    invoices = invoices.filter(inv => inv.status === filterValue);
  }

  // Sort by creation date descending
  invoices.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

  if (invoices.length === 0) {
    tbody.innerHTML = '';
    if (emptyState) emptyState.style.display = 'block';
    table.style.display = 'none';
    return;
  }

  if (emptyState) emptyState.style.display = 'none';
  table.style.display = '';

  tbody.innerHTML = invoices.map(inv => {
    const statusClass = `status-${inv.status || 'draft'}`;
    const statusLabel = inv.status ? inv.status.charAt(0).toUpperCase() + inv.status.slice(1) : 'Draft';
    const total = parseFloat(inv.total) || 0;
    const symbol = getCurrencySymbol(inv.currency || 'GBP');

    const date = inv.invoiceDate ? formatDisplayDate(inv.invoiceDate) : '-';
    const due = inv.dueDate ? formatDisplayDate(inv.dueDate) : '-';

    return `
      <tr>
        <td><strong>${escapeHtml(inv.invoiceNumber || '-')}</strong></td>
        <td>${escapeHtml(inv.clientName || '-')}</td>
        <td>${date}</td>
        <td>${due}</td>
        <td><strong>${symbol}${total.toFixed(2)}</strong></td>
        <td><span class="status-badge ${statusClass}">${statusLabel}</span></td>
        <td class="history-actions">
          <button class="btn btn-sm btn-outline history-view" data-id="${inv.id}">View</button>
          <button class="btn btn-sm btn-outline history-download" data-id="${inv.id}">PDF</button>
          <button class="btn btn-sm btn-outline history-status" data-id="${inv.id}" data-status="${inv.status}">${inv.status === 'draft' ? 'Send' : inv.status === 'sent' ? 'Pay' : ''}</button>
          <button class="btn btn-sm btn-outline history-delete" data-id="${inv.id}" style="color:var(--red)">Delete</button>
        </td>
      </tr>
    `;
  }).join('');

  setupHistoryActions();
}

/**
 * Set up event listeners on history action buttons.
 */
function setupHistoryActions() {
  // View
  document.querySelectorAll('.history-view').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.id;
      const invoice = getInvoices().find(i => i.id === id);
      if (invoice) showPreview(invoice);
    });
  });

  // Download PDF
  document.querySelectorAll('.history-download').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.id;
      const invoice = getInvoices().find(i => i.id === id);
      if (invoice) downloadInvoicePDF(invoice);
    });
  });

  // Status change (draft → sent → paid)
  document.querySelectorAll('.history-status').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.id;
      const currentStatus = btn.dataset.status;
      let newStatus;
      if (currentStatus === 'draft') newStatus = 'sent';
      else if (currentStatus === 'sent') newStatus = 'paid';
      else return;

      updateInvoice(id, { status: newStatus });
      renderHistory();
    });
  });

  // Delete
  document.querySelectorAll('.history-delete').forEach(btn => {
    btn.addEventListener('click', () => {
      if (confirm('Delete this invoice? This action cannot be undone.')) {
        deleteInvoice(btn.dataset.id);
        renderHistory();
      }
    });
  });
}

/**
 * Set up status filter dropdown.
 */
function setupStatusFilter() {
  document.getElementById('statusFilter')?.addEventListener('change', renderHistory);
}

/**
 * Export invoices as CSV.
 */
function setupExportCsv() {
  document.getElementById('exportCsvBtn')?.addEventListener('click', () => {
    const invoices = getInvoices();
    if (invoices.length === 0) {
      alert('No invoices to export.');
      return;
    }

    const headers = ['Invoice #', 'Client', 'Date', 'Due Date', 'Subtotal', 'VAT', 'Total', 'Status', 'Currency'];
    const rows = invoices.map(inv => [
      inv.invoiceNumber || '',
      inv.clientName || '',
      inv.invoiceDate || '',
      inv.dueDate || '',
      (parseFloat(inv.subtotal) || 0).toFixed(2),
      (parseFloat(inv.vatAmount) || 0).toFixed(2),
      (parseFloat(inv.total) || 0).toFixed(2),
      inv.status || 'draft',
      inv.currency || 'GBP',
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stampd-invoices-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  });
}

/**
 * Show invoice preview modal.
 */
export function showPreview(invoice) {
  const modal = document.getElementById('previewModal');
  const content = document.getElementById('previewContent');

  const statusClass = `preview-status-${invoice.status || 'draft'}`;
  const statusLabel = invoice.status ? invoice.status.charAt(0).toUpperCase() + invoice.status.slice(1) : 'Draft';
  const symbol = getCurrencySymbol(invoice.currency || 'GBP');

  content.innerHTML = `
    <div class="preview-invoice">
      <div class="preview-header">
        <div>
          <div class="preview-brand">£ Stampd</div>
          <div style="font-size:0.8rem;color:var(--gray-400);margin-top:4px;">
            ${escapeHtml(invoice.yourName || '')}
          </div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:1.3rem;font-weight:700;">INVOICE</div>
          <span class="preview-status-badge ${statusClass}">${statusLabel}</span>
        </div>
      </div>

      <div class="preview-addresses">
        <div>
          <div class="preview-addr-label">From</div>
          ${escapeHtml(invoice.yourName || 'Your Business')}<br>
          ${escapeHtml(invoice.yourAddress || '')}<br>
          ${escapeHtml(invoice.yourEmail || '')}
          ${invoice.yourVat ? `<br>VAT: ${escapeHtml(invoice.yourVat)}` : ''}
        </div>
        <div>
          <div class="preview-addr-label">To</div>
          ${escapeHtml(invoice.clientName || 'Client')}<br>
          ${escapeHtml(invoice.clientAddress || '')}<br>
          ${escapeHtml(invoice.clientEmail || '')}
          ${invoice.clientVat ? `<br>VAT: ${escapeHtml(invoice.clientVat)}` : ''}
        </div>
      </div>

      <div class="preview-details">
        <div><div class="preview-dtl-label">Invoice #</div>${escapeHtml(invoice.invoiceNumber || '-')}</div>
        <div><div class="preview-dtl-label">Date</div>${formatDisplayDate(invoice.invoiceDate)}</div>
        <div><div class="preview-dtl-label">Due Date</div>${formatDisplayDate(invoice.dueDate)}</div>
        <div><div class="preview-dtl-label">VAT Rate</div>${invoice.vatRate || 0}%</div>
        <div><div class="preview-dtl-label">Currency</div>${invoice.currency || 'GBP'}</div>
      </div>

      <table class="preview-table">
        <thead>
          <tr>
            <th>Description</th>
            <th class="preview-amt">Qty</th>
            <th class="preview-amt">Unit Price</th>
            <th class="preview-amt">Total</th>
          </tr>
        </thead>
        <tbody>
          ${(invoice.items || []).map(item => `
            <tr>
              <td>${escapeHtml(item.description || '-')}</td>
              <td class="preview-amt">${item.quantity || 0}</td>
              <td class="preview-amt">${symbol}${(parseFloat(item.unitPrice) || 0).toFixed(2)}</td>
              <td class="preview-amt">${symbol}${((parseFloat(item.quantity) || 0) * (parseFloat(item.unitPrice) || 0)).toFixed(2)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>

      <div class="preview-totals">
        <div class="preview-totals-row">
          <span>Subtotal</span>
          <span>${symbol}${(parseFloat(invoice.subtotal) || 0).toFixed(2)}</span>
        </div>
        <div class="preview-totals-row">
          <span>VAT (${invoice.vatRate || 0}%)</span>
          <span>${symbol}${(parseFloat(invoice.vatAmount) || 0).toFixed(2)}</span>
        </div>
        <div class="preview-totals-row preview-totals-final">
          <span>Total</span>
          <span>${symbol}${(parseFloat(invoice.total) || 0).toFixed(2)}</span>
        </div>
      </div>

      ${invoice.notes ? `<div class="preview-notes">${escapeHtml(invoice.notes)}</div>` : ''}
    </div>
  `;

  modal.classList.add('active');

  // Store current invoice for download/print
  modal.dataset.invoiceId = invoice.id;

  // Setup modal buttons
  document.getElementById('modalDownloadPdf').onclick = () => {
    downloadInvoicePDF(invoice);
  };

  document.getElementById('modalPrint').onclick = () => {
    window.print();
  };

  document.getElementById('modalClose').onclick = () => modal.classList.remove('active');
  document.getElementById('modalCloseBtn').onclick = () => modal.classList.remove('active');
  modal.onclick = (e) => { if (e.target === modal) modal.classList.remove('active'); };
}

/**
 * Simple HTML escape.
 */
function escapeHtml(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}