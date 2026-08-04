import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDate, formatDateTime } from '../../lib/formatDate';

const STATUS_LABELS = { PENDING: 'Pending', APPROVED: 'Approved', REJECTED: 'Rejected' };

function detailFor(request) {
  if (request.status === 'APPROVED' && request.fulfilmentStatus === 'ISSUED') {
    return `Issued ${formatDate(request.issuedAt)} by ${request.issuedBy?.fullName || request.issuedBy?.email || '—'}`;
  }
  if (request.status === 'APPROVED' && request.fulfilmentStatus === 'UNFULFILLED') return 'Awaiting issue';
  if (request.status === 'REJECTED') return request.rejectionReason || '—';
  return '—';
}

function imageFormatFromDataUrl(dataUrl) {
  const match = /^data:image\/(png|jpe?g|webp)/i.exec(dataUrl || '');
  if (!match) return null;
  const ext = match[1].toLowerCase();
  if (ext === 'jpg' || ext === 'jpeg') return 'JPEG';
  return ext.toUpperCase();
}

// Same header/footer drawing as expenses/expenseReportPdf.js — reused
// verbatim (not re-picked) per the dataviz skill's "one system" rule, just
// without the currency-specific summary formatting.
function drawReportHeader(doc, {
  schoolName, logoDataUrl, title, scopeLines,
}) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 40;
  const centerX = pageWidth / 2;
  const logoFormat = logoDataUrl ? imageFormatFromDataUrl(logoDataUrl) : null;
  const logoWidth = 100;
  const logoHeight = 64;

  let y = 28;
  if (logoFormat) {
    try {
      doc.addImage(logoDataUrl, logoFormat, centerX - logoWidth / 2, y, logoWidth, logoHeight);
    } catch {
      // Malformed/unsupported image — skip it rather than break the export.
    }
    y += logoHeight + 8;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text(schoolName || 'School', centerX, y, { align: 'center' });

  y += 22;
  doc.setFontSize(17);
  doc.text(title, centerX, y, { align: 'center' });

  y += 18;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(100, 116, 139);
  scopeLines.filter(Boolean).forEach((line) => {
    doc.text(line, centerX, y, { align: 'center' });
    y += 13;
  });

  y += 10;
  doc.setDrawColor(226, 232, 240);
  doc.line(marginX, y, pageWidth - marginX, y);

  return y + 24;
}

function drawSummaryStats(doc, y, stats) {
  const marginX = 40;
  const pageWidth = doc.internal.pageSize.getWidth();
  const contentWidth = pageWidth - marginX * 2;
  const colWidth = contentWidth / stats.length;

  stats.forEach((stat, i) => {
    const x = marginX + i * colWidth;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(stat.label.toUpperCase(), x, y);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(stat.value, x, y + 16);
  });

  return y + 36;
}

function drawFooter(doc) {
  const marginX = 40;
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(120);
    doc.text(
      `Generated ${formatDateTime(new Date())} — Page ${i} of ${pageCount}`,
      marginX,
      doc.internal.pageSize.getHeight() - 24,
    );
  }
}

export function generateInventoryReportPdf({
  requests, totalQuantity, schoolName, logoDataUrl, from, to, scopeLabel,
}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const marginX = 40;

  let y = drawReportHeader(doc, {
    schoolName,
    logoDataUrl,
    title: 'Inventory Requests Report',
    scopeLines: [[`${formatDate(from)} – ${formatDate(to)}`, scopeLabel].filter(Boolean).join('  ·  ')],
  });

  y = drawSummaryStats(doc, y, [
    { label: 'Requests', value: String(requests.length) },
    { label: 'Total quantity', value: totalQuantity.toLocaleString() },
  ]);

  const rows = requests.map((request, index) => [
    index + 1,
    formatDate(request.createdAt),
    request.InventoryItem?.name || '—',
    `${request.quantity} ${request.InventoryItem?.unit || ''}`.trim(),
    request.purpose,
    request.requestedBy?.fullName || request.requestedBy?.email || '—',
    STATUS_LABELS[request.status] || request.status,
    detailFor(request),
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [['#', 'Date', 'Item', 'Qty', 'Purpose', 'Requested by', 'Status', 'Detail']],
    body: rows,
    foot: [['', '', '', String(totalQuantity), '', '', '', 'Total quantity']],
    theme: 'grid',
    styles: {
      font: 'helvetica', fontSize: 9, cellPadding: 6, overflow: 'linebreak',
    },
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    footStyles: {
      fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 10,
    },
    columnStyles: { 0: { cellWidth: 24 }, 3: { halign: 'right' } },
  });

  drawFooter(doc);

  doc.save(`inventory-report-${from}-to-${to}.pdf`);
}
