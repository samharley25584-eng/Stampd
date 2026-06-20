/**
 * Storage module — localStorage wrapper for Stampd invoices.
 * All invoice data is persisted in the browser's localStorage.
 */

const STORAGE_KEY = 'stampd_invoices';
const CONFIG_KEY = 'stampd_config';

/**
 * Get all invoices from localStorage.
 * @returns {Array}
 */
export function getInvoices() {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}

/**
 * Save invoices to localStorage.
 * @param {Array} invoices
 */
export function saveInvoices(invoices) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(invoices));
}

/**
 * Get a single invoice by ID.
 * @param {string} id
 * @returns {object|null}
 */
export function getInvoice(id) {
  const invoices = getInvoices();
  return invoices.find(inv => inv.id === id) || null;
}

/**
 * Add a new invoice.
 * @param {object} invoice
 * @returns {object} the saved invoice with generated id
 */
export function addInvoice(invoice) {
  const invoices = getInvoices();
  const newInvoice = {
    ...invoice,
    id: generateId(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  invoices.push(newInvoice);
  saveInvoices(invoices);
  return newInvoice;
}

/**
 * Update an existing invoice.
 * @param {string} id
 * @param {object} updates
 * @returns {object|null}
 */
export function updateInvoice(id, updates) {
  const invoices = getInvoices();
  const idx = invoices.findIndex(inv => inv.id === id);
  if (idx === -1) return null;
  invoices[idx] = { ...invoices[idx], ...updates, updatedAt: new Date().toISOString() };
  saveInvoices(invoices);
  return invoices[idx];
}

/**
 * Delete an invoice.
 * @param {string} id
 * @returns {boolean}
 */
export function deleteInvoice(id) {
  const invoices = getInvoices();
  const filtered = invoices.filter(inv => inv.id !== id);
  if (filtered.length === invoices.length) return false;
  saveInvoices(filtered);
  return true;
}

/**
 * Get the next invoice number (auto-incrementing INV-XXXX format).
 * @returns {string}
 */
export function getNextInvoiceNumber() {
  const invoices = getInvoices();
  let max = 0;
  invoices.forEach(inv => {
    const match = inv.invoiceNumber && inv.invoiceNumber.match(/^INV-(\d+)$/);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > max) max = num;
    }
  });
  const next = max + 1;
  return `INV-${String(next).padStart(4, '0')}`;
}

/**
 * Get app configuration from localStorage.
 * @returns {object}
 */
export function getConfig() {
  try {
    const data = localStorage.getItem(CONFIG_KEY);
    return data ? JSON.parse(data) : {};
  } catch {
    return {};
  }
}

/**
 * Save app configuration.
 * @param {object} config
 */
export function saveConfig(config) {
  localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
}

/**
 * Generate a simple unique ID.
 * @returns {string}
 */
function generateId() {
  return Date.now().toString(36) + '-' + Math.random().toString(36).substring(2, 9);
}