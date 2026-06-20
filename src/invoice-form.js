/**
 * Invoice form module — handles the invoice creation/editing form.
 */

import { getNextInvoiceNumber } from './storage.js';

/**
 * Initialise the invoice form: set up date defaults, VAT toggle, item management, etc.
 */
export function initInvoiceForm() {
  setDefaultDates();
  setupVatToggle();
  setupAddItem();
  setupItemDelegation();
  setupAutoRecalc();

  // Set initial invoice number
  document.getElementById('invoiceNumber').value = getNextInvoiceNumber();
}

/**
 * Set default invoice date (today) and due date (+30 days).
 */
function setDefaultDates() {
  const today = new Date();
  const due = new Date(today);
  due.setDate(due.getDate() + 30);

  const fmt = (d) => d.toISOString().split('T')[0];
  document.getElementById('invoiceDate').value = fmt(today);
  document.getElementById('dueDate').value = fmt(due);
}

/**
 * Show/hide custom VAT input based on selection.
 */
function setupVatToggle() {
  const vatSelect = document.getElementById('vatRate');
  const customGroup = document.getElementById('customVatGroup');

  vatSelect.addEventListener('change', () => {
    customGroup.style.display = vatSelect.value === 'custom' ? 'block' : 'none';
    recalcTotals();
  });

  document.getElementById('customVat').addEventListener('input', recalcTotals);
}

/**
 * Add a new empty line item row.
 */
function setupAddItem() {
  document.getElementById('addItemBtn').addEventListener('click', () => {
    addItemRow('', 1, 0);
    recalcTotals();
  });
}

/**
 * Add an item row to the table.
 */
export function addItemRow(description = '', quantity = 1, unitPrice = 0) {
  const tbody = document.getElementById('itemsBody');
  const tr = document.createElement('tr');
  tr.innerHTML = `
    <td><input type="text" class="form-input item-desc" value="${escapeHtml(description)}" placeholder="Service or product description"></td>
    <td><input type="number" class="form-input item-qty" value="${quantity}" min="0" step="1"></td>
    <td><input type="number" class="form-input item-price" value="${unitPrice}" min="0" step="0.01" placeholder="0.00"></td>
    <td class="item-row-total">£0.00</td>
    <td><button class="delete-item-btn" title="Remove item">✕</button></td>
  `;
  tbody.appendChild(tr);

  // Add event listeners for recalc
  const qtyInput = tr.querySelector('.item-qty');
  const priceInput = tr.querySelector('.item-price');
  qtyInput.addEventListener('input', recalcTotals);
  priceInput.addEventListener('input', recalcTotals);
}

/**
 * Delegate delete events for item rows.
 */
function setupItemDelegation() {
  document.getElementById('itemsBody').addEventListener('click', (e) => {
    if (e.target.classList.contains('delete-item-btn')) {
      const row = e.target.closest('tr');
      if (row && document.querySelectorAll('#itemsBody tr').length > 1) {
        row.remove();
        recalcTotals();
      }
    }
  });
}

/**
 * Recalculate subtotal, VAT, and total based on line items and VAT rate.
 */
function setupAutoRecalc() {
  // Listen on fields that already exist
  document.querySelectorAll('.item-qty, .item-price').forEach(el => {
    el.addEventListener('input', recalcTotals);
  });
  document.getElementById('vatRate').addEventListener('change', recalcTotals);
  document.getElementById('customVat').addEventListener('input', recalcTotals);
}

/**
 * Recalculate and display totals.
 */
export function recalcTotals() {
  const rows = document.querySelectorAll('#itemsBody tr');
  let subtotal = 0;

  rows.forEach(row => {
    const qty = parseFloat(row.querySelector('.item-qty')?.value) || 0;
    const price = parseFloat(row.querySelector('.item-price')?.value) || 0;
    const lineTotal = qty * price;
    const totalCell = row.querySelector('.item-row-total');
    if (totalCell) {
      totalCell.textContent = '£' + lineTotal.toFixed(2);
    }
    subtotal += lineTotal;
  });

  // Determine VAT rate
  let vatRate = 0;
  const vatSelect = document.getElementById('vatRate');
  if (vatSelect.value === 'custom') {
    vatRate = parseFloat(document.getElementById('customVat').value) || 0;
  } else {
    vatRate = parseFloat(vatSelect.value) || 0;
  }

  const vatAmount = subtotal * (vatRate / 100);
  const total = subtotal + vatAmount;

  document.getElementById('subtotal').textContent = '£' + subtotal.toFixed(2);
  document.getElementById('vatLabel').textContent = vatRate;
  document.getElementById('vatAmount').textContent = '£' + vatAmount.toFixed(2);
  document.getElementById('total').textContent = '£' + total.toFixed(2);
}

/**
 * Collect form data into an invoice object.
 * @returns {object}
 */
export function collectFormData(status = 'draft') {
  const items = [];
  document.querySelectorAll('#itemsBody tr').forEach(row => {
    const description = row.querySelector('.item-desc')?.value || '';
    const quantity = parseFloat(row.querySelector('.item-qty')?.value) || 0;
    const unitPrice = parseFloat(row.querySelector('.item-price')?.value) || 0;
    if (description || quantity > 0 || unitPrice > 0) {
      items.push({ description, quantity, unitPrice });
    }
  });

  let vatRate = 0;
  const vatSelect = document.getElementById('vatRate');
  if (vatSelect.value === 'custom') {
    vatRate = parseFloat(document.getElementById('customVat').value) || 0;
  } else {
    vatRate = parseFloat(vatSelect.value) || 0;
  }

  const subtotal = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  const vatAmount = subtotal * (vatRate / 100);
  const total = subtotal + vatAmount;

  return {
    yourName: document.getElementById('yourName').value,
    yourAddress: document.getElementById('yourAddress').value,
    yourEmail: document.getElementById('yourEmail').value,
    yourVat: document.getElementById('yourVat').value,
    clientName: document.getElementById('clientName').value,
    clientAddress: document.getElementById('clientAddress').value,
    clientEmail: document.getElementById('clientEmail').value,
    clientVat: document.getElementById('clientVat').value,
    invoiceNumber: document.getElementById('invoiceNumber').value || getNextInvoiceNumber(),
    invoiceDate: document.getElementById('invoiceDate').value,
    dueDate: document.getElementById('dueDate').value,
    vatRate,
    currency: document.getElementById('currency').value,
    items,
    subtotal,
    vatAmount,
    total,
    notes: document.getElementById('invoiceNotes').value,
    status,
  };
}

/**
 * Load invoice data into the form for editing.
 * @param {object} invoice
 */
export function loadFormData(invoice) {
  if (!invoice) return;
  document.getElementById('yourName').value = invoice.yourName || '';
  document.getElementById('yourAddress').value = invoice.yourAddress || '';
  document.getElementById('yourEmail').value = invoice.yourEmail || '';
  document.getElementById('yourVat').value = invoice.yourVat || '';
  document.getElementById('clientName').value = invoice.clientName || '';
  document.getElementById('clientAddress').value = invoice.clientAddress || '';
  document.getElementById('clientEmail').value = invoice.clientEmail || '';
  document.getElementById('clientVat').value = invoice.clientVat || '';
  document.getElementById('invoiceNumber').value = invoice.invoiceNumber || getNextInvoiceNumber();
  document.getElementById('invoiceDate').value = invoice.invoiceDate || '';
  document.getElementById('dueDate').value = invoice.dueDate || '';
  document.getElementById('invoiceNotes').value = invoice.notes || '';
  document.getElementById('currency').value = invoice.currency || 'GBP';

  // VAT rate
  const standardRates = ['20', '5', '0'];
  if (standardRates.includes(String(invoice.vatRate))) {
    document.getElementById('vatRate').value = String(invoice.vatRate);
    document.getElementById('customVatGroup').style.display = 'none';
  } else {
    document.getElementById('vatRate').value = 'custom';
    document.getElementById('customVatGroup').style.display = 'block';
    document.getElementById('customVat').value = invoice.vatRate || 0;
  }

  // Items
  const tbody = document.getElementById('itemsBody');
  tbody.innerHTML = '';
  if (invoice.items && invoice.items.length > 0) {
    invoice.items.forEach(item => {
      addItemRow(item.description, item.quantity, item.unitPrice);
    });
  } else {
    addItemRow('', 1, 0);
  }

  recalcTotals();
}

/**
 * Reset the form to blank state.
 */
export function resetForm() {
  document.getElementById('yourName').value = '';
  document.getElementById('yourAddress').value = '';
  document.getElementById('yourEmail').value = '';
  document.getElementById('yourVat').value = '';
  document.getElementById('clientName').value = '';
  document.getElementById('clientAddress').value = '';
  document.getElementById('clientEmail').value = '';
  document.getElementById('clientVat').value = '';
  document.getElementById('invoiceNumber').value = getNextInvoiceNumber();
  const today = new Date();
  const due = new Date(today);
  due.setDate(due.getDate() + 30);
  document.getElementById('invoiceDate').value = today.toISOString().split('T')[0];
  document.getElementById('dueDate').value = due.toISOString().split('T')[0];
  document.getElementById('invoiceNotes').value = '';
  document.getElementById('currency').value = 'GBP';
  document.getElementById('vatRate').value = '20';
  document.getElementById('customVatGroup').style.display = 'none';
  document.getElementById('customVat').value = '';

  const tbody = document.getElementById('itemsBody');
  tbody.innerHTML = '';
  addItemRow('', 1, 0);
  recalcTotals();

  document.getElementById('appStatus').textContent = '';
}

/**
 * Simple HTML escape.
 */
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}