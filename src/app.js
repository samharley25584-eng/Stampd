/**
 * Stampd — Main application entry point.
 * Handles navigation, tab switching, and orchestrates modules.
 */

import { getInvoices, addInvoice, updateInvoice, getInvoice, getNextInvoiceNumber } from './storage.js';
import { initInvoiceForm, collectFormData, resetForm, loadFormData, recalcTotals, addItemRow } from './invoice-form.js';
import { initInvoiceHistory, renderHistory, showPreview } from './invoice-list.js';
import { downloadInvoicePDF } from './pdf.js';

document.addEventListener('DOMContentLoaded', () => {
  initNavigation();
  initAppTabs();
  initInvoiceForm();
  initInvoiceHistory();
  initInvoiceActions();

  // Ensure there's at least one item row when on app page
  const tbody = document.getElementById('itemsBody');
  if (tbody && tbody.children.length === 0) {
    addItemRow('', 1, 0);
    recalcTotals();
  }
});

// ===== NAVIGATION =====

function initNavigation() {
  // Handle nav links
  document.querySelectorAll('[data-nav]').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const page = link.dataset.nav;

      if (page === 'home' || page === 'features' || page === 'pricing') {
        showPage('home');

        if (page === 'features') {
          document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' });
        } else if (page === 'pricing') {
          document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' });
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      } else if (page === 'app') {
        showPage('app');
        // Refresh invoice number when entering app
        document.getElementById('invoiceNumber').value = getNextInvoiceNumber();
      }
    });
  });

  // Mobile nav toggle
  document.getElementById('navToggle')?.addEventListener('click', () => {
    document.querySelector('.nav-links')?.classList.toggle('open');
  });

  // Close menu on link click (mobile)
  document.querySelectorAll('.nav-links a').forEach(a => {
    a.addEventListener('click', () => {
      document.querySelector('.nav-links')?.classList.remove('open');
    });
  });
}

function showPage(pageId) {
  // Hide all pages
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  // Show target page
  const target = document.getElementById(`page-${pageId}`);
  if (target) target.classList.add('active');

  // Close mobile nav
  document.querySelector('.nav-links')?.classList.remove('open');

  // Refresh history when switching to it
  if (pageId === 'app') {
    renderHistory();
  }
}

// ===== APP TABS =====

function initAppTabs() {
  document.querySelectorAll('.app-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.tab;

      // Update tab buttons
      document.querySelectorAll('.app-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');

      // Show tab content
      document.querySelectorAll('.app-tab-content').forEach(c => c.classList.remove('active'));
      const targetContent = document.getElementById(`tab-${target}`);
      if (targetContent) targetContent.classList.add('active');

      if (target === 'history') {
        renderHistory();
      } else if (target === 'new') {
        document.getElementById('invoiceNumber').value = getNextInvoiceNumber();
      }
    });
  });
}

// ===== INVOICE ACTIONS =====

function initInvoiceActions() {
  // Save as Draft
  document.getElementById('saveInvoiceBtn')?.addEventListener('click', () => {
    saveCurrentInvoice('draft', '💾 Invoice saved as draft');
  });

  // Send (mark as sent + download PDF)
  document.getElementById('sendInvoiceBtn')?.addEventListener('click', () => {
    const result = saveCurrentInvoice('sent', '📤 Invoice marked as sent! PDF downloaded.');
    if (result) {
      downloadInvoicePDF(result);
    }
  });

  // Preview
  document.getElementById('previewInvoiceBtn')?.addEventListener('click', () => {
    const data = collectFormData('draft');
    showPreview(data);
  });
}

/**
 * Save the current invoice form data.
 * If editing, updates existing; otherwise creates new.
 * @param {string} status
 * @param {string} successMsg
 * @returns {object|null}
 */
function saveCurrentInvoice(status, successMsg) {
  const clientName = document.getElementById('clientName').value.trim();
  if (!clientName) {
    document.getElementById('appStatus').textContent = '⚠️ Please enter a client name.';
    document.getElementById('appStatus').style.color = 'var(--red)';
    return null;
  }

  const data = collectFormData(status);
  const invoiceNumber = data.invoiceNumber;

  // Check if this invoice already exists (editing)
  const existing = getInvoices().find(inv => inv.invoiceNumber === invoiceNumber);

  let saved;
  if (existing) {
    saved = updateInvoice(existing.id, data);
    document.getElementById('appStatus').textContent = '✅ Invoice updated!';
  } else {
    saved = addInvoice(data);
    document.getElementById('appStatus').textContent = successMsg;
  }

  document.getElementById('appStatus').style.color = 'var(--green)';

  // Refresh invoice number for next invoice
  setTimeout(() => {
    resetForm();
  }, 800);

  // Switch to history tab briefly to show the update, but the form will be cleared
  // Actually let's keep them on new invoice tab with a fresh form
  setTimeout(() => {
    document.getElementById('appStatus').textContent = '';
  }, 3000);

  return saved;
}

// Make resetForm globally accessible for debugging
window.stampd = { resetForm, collectFormData };