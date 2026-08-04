import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDateTime } from '../../lib/formatDate';

const TYPE_LABELS = { RESTOCK: 'Restock', ISSUE: 'Issued' };

function imageFormatFromDataUrl(dataUrl) {
  const match = /^data:image\/(png|jpe?g|webp)/i.exec(dataUrl || '');
  if (!match) return null;
  const ext = match[1].toLowerCase();
  if (ext === 'jpg' || ext === 'jpeg') return 'JPEG';
  return ext.toUpperCase();
}

// Same header/footer drawing as inventory/inventoryReportPdf.js — reused
// verbatim per the dataviz skill's "one system" rule.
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

export function generateStockMovementPdf({
  item, movements, schoolName, logoDataUrl,
}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const marginX = 40;

  const y = drawReportHeader(doc, {
    schoolName,
    logoDataUrl,
    title: `Stock History — ${item.name}`,
    scopeLines: [`Currently ${item.currentStockQty} ${item.unit} in store`],
  });

  const rows = movements.map((m) => [
    formatDateTime(m.createdAt),
    TYPE_LABELS[m.type] || m.type,
    `${m.type === 'ISSUE' ? '-' : '+'}${m.quantity} ${item.unit}`,
    `${m.balanceAfter} ${item.unit}`,
    m.performedBy?.fullName || m.performedBy?.email || '—',
    m.note || m.InventoryRequest?.purpose || '—',
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [['Date', 'Type', 'Quantity', 'Balance after', 'By', 'Detail']],
    body: rows,
    theme: 'grid',
    styles: {
      font: 'helvetica', fontSize: 9, cellPadding: 6, overflow: 'linebreak',
    },
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' } },
  });

  drawFooter(doc);

  doc.save(`stock-history-${item.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.pdf`);
}
