/**
 * PDF generation module for Stampd.
 * Uses jsPDF and jspdf-autotable (loaded from CDN via index.html).
 */

/**
 * Format a number as GBP currency.
 * @param {number} amount
 * @returns {string}
 */
function formatCurrency(amount, currency = 'GBP') {
  const symbols = { GBP: '£', EUR: '€', USD: '$' };
  const sym = symbols[currency] || '£';
  return sym + amount.toFixed(2);
}

/**
 * Format a date string (ISO) to dd/mm/yyyy.
 * @param {string} dateStr
 * @returns {string}
 */
function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + (dateStr.includes('T') ? '' : 'T00:00:00'));
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

/**
 * Generate a professional PDF invoice and trigger download.
 * @param {object} invoice - The invoice data object
 */
export function downloadInvoicePDF(invoice) {
  const { jsPDF } = window.jspdf;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 20;
  const contentWidth = pageWidth - margin * 2;
  let y = margin;

  // Colours
  const navy = [26, 35, 126];
  const emerald = [0, 200, 83];
  const gray = [107, 114, 128];

  // --- HEADER ---
  // Navy header bar
  doc.setFillColor(...navy);
  doc.rect(0, 0, pageWidth, 40, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(26);
  doc.setFont(undefined, 'bold');
  doc.text('£ Stampd', margin, 28);

  // Invoice title on right
  doc.setFontSize(20);
  doc.text('INVOICE', pageWidth - margin, 28, { align: 'right' });

  y = 52;

  // --- STATUS BADGE ---
  const statusColors = {
    draft: [156, 163, 175],
    sent: [21, 101, 192],
    paid: [46, 125, 50],
  };
  const statusBg = statusColors[invoice.status] || gray;
  doc.setFillColor(...statusBg);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(9);
  doc.setFont(undefined, 'bold');
  const statusLabel = invoice.status ? invoice.status.charAt(0).toUpperCase() + invoice.status.slice(1) : 'Draft';
  doc.text(statusLabel, pageWidth - margin - 14, y - 3, { align: 'center' });
  doc.roundedRect(pageWidth - margin - 34, y - 9, 34, 8, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(9);
  doc.setFont(undefined, 'bold');
  doc.text(statusLabel, pageWidth - margin - 17, y - 3, { align: 'center' });

  y += 10;

  // --- ADDRESSES ---
  doc.setTextColor(60, 60, 60);
  doc.setFontSize(8);
  doc.setFont(undefined, 'bold');
  doc.text('FROM', margin, y);
  doc.text('TO', margin + contentWidth / 2, y);

  y += 5;
  doc.setFontSize(10);
  doc.setFont(undefined, 'normal');
  doc.setTextColor(30, 30, 30);

  const fromLines = [
    invoice.yourName || 'Your Business',
    invoice.yourAddress || '',
    `Email: ${invoice.yourEmail || ''}`,
    invoice.yourVat ? `VAT: ${invoice.yourVat}` : '',
  ].filter(l => l);

  const toLines = [
    invoice.clientName || 'Client',
    invoice.clientAddress || '',
    `Email: ${invoice.clientEmail || ''}`,
    invoice.clientVat ? `VAT: ${invoice.clientVat}` : '',
  ].filter(l => l);

  fromLines.forEach((line, i) => {
    doc.text(line, margin, y + i * 5);
  });
  toLines.forEach((line, i) => {
    doc.text(line, margin + contentWidth / 2, y + i * 5);
  });

  y += Math.max(fromLines.length, toLines.length) * 5 + 8;

  // --- DETAILS ROW ---
  doc.setFillColor(245, 247, 250);
  doc.rect(margin, y - 3, contentWidth, 20, 'F');

  doc.setFontSize(7);
  doc.setFont(undefined, 'bold');
  doc.setTextColor(...gray);
  doc.text('INVOICE #', margin, y + 3);
  doc.text('DATE', margin + contentWidth * 0.3, y + 3);
  doc.text('DUE DATE', margin + contentWidth * 0.55, y + 3);
  doc.text('VAT RATE', margin + contentWidth * 0.8, y + 3);

  doc.setFontSize(10);
  doc.setFont(undefined, 'normal');
  doc.setTextColor(30, 30, 30);
  doc.text(invoice.invoiceNumber || '', margin, y + 10);
  doc.text(formatDate(invoice.invoiceDate), margin + contentWidth * 0.3, y + 10);
  doc.text(formatDate(invoice.dueDate), margin + contentWidth * 0.55, y + 10);
  doc.text(`${invoice.vatRate || 0}%`, margin + contentWidth * 0.8, y + 10);

  y += 22;

  // --- LINE ITEMS TABLE ---
  const tableHeaders = [['Description', 'Qty', 'Unit Price', 'Total']];
  const tableRows = (invoice.items || []).map(item => [
    item.description || '',
    String(item.quantity || 0),
    formatCurrency(parseFloat(item.unitPrice) || 0, invoice.currency),
    formatCurrency((parseFloat(item.quantity) || 0) * (parseFloat(item.unitPrice) || 0), invoice.currency),
  ]);

  doc.autoTable({
    head: tableHeaders,
    body: tableRows,
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: {
      fillColor: navy,
      textColor: 255,
      fontStyle: 'bold',
      fontSize: 9,
    },
    bodyStyles: {
      fontSize: 9,
      textColor: [30, 30, 30],
    },
    alternateRowStyles: {
      fillColor: [249, 250, 251],
    },
    columnStyles: {
      0: { cellWidth: contentWidth * 0.45 },
      1: { cellWidth: contentWidth * 0.15, halign: 'center' },
      2: { cellWidth: contentWidth * 0.2, halign: 'right' },
      3: { cellWidth: contentWidth * 0.2, halign: 'right' },
    },
  });

  y = doc.lastAutoTable.finalY + 10;

  // --- TOTALS ---
  const totalsX = pageWidth - margin - 70;
  const vatAmount = parseFloat(invoice.vatAmount) || 0;
  const subtotal = parseFloat(invoice.subtotal) || 0;
  const total = parseFloat(invoice.total) || 0;

  doc.setFontSize(9);
  doc.setTextColor(...gray);
  doc.text('Subtotal', totalsX, y);
  doc.text(formatCurrency(subtotal, invoice.currency), pageWidth - margin, y, { align: 'right' });

  y += 6;
  doc.text(`VAT (${invoice.vatRate || 0}%)`, totalsX, y);
  doc.text(formatCurrency(vatAmount, invoice.currency), pageWidth - margin, y, { align: 'right' });

  y += 4;
  doc.setDrawColor(...gray);
  doc.line(totalsX, y, pageWidth - margin, y);

  y += 6;
  doc.setFontSize(13);
  doc.setFont(undefined, 'bold');
  doc.setTextColor(...navy);
  doc.text('Total:', totalsX, y);
  doc.text(formatCurrency(total, invoice.currency), pageWidth - margin, y, { align: 'right' });

  y += 16;

  // --- NOTES ---
  if (invoice.notes) {
    doc.setFillColor(245, 247, 250);
    doc.rect(margin, y, contentWidth, 20, 'F');
    doc.setFontSize(8);
    doc.setFont(undefined, 'bold');
    doc.setTextColor(...gray);
    doc.text('NOTES / PAYMENT TERMS', margin + 4, y + 6);
    doc.setFont(undefined, 'normal');
    doc.setTextColor(60, 60, 60);
    doc.setFontSize(8);
    doc.text(invoice.notes, margin + 4, y + 14);
  }

  // --- FOOTER ---
  y = doc.internal.pageSize.getHeight() - 15;
  doc.setFontSize(7);
  doc.setTextColor(...gray);
  doc.text('Generated by Stampd — UK invoicing made simple', margin, y, { align: 'left' });
  doc.text(`Invoice ${invoice.invoiceNumber}`, pageWidth - margin, y, { align: 'right' });

  // Save
  doc.save(`${invoice.invoiceNumber || 'invoice'}.pdf`);
}