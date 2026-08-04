import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDate, formatDateTime } from '../../lib/formatDate';

function imageFormatFromDataUrl(dataUrl) {
  const match = /^data:image\/(png|jpe?g|webp)/i.exec(dataUrl || '');
  if (!match) return null;
  const ext = match[1].toLowerCase();
  if (ext === 'jpg' || ext === 'jpeg') return 'JPEG';
  return ext.toUpperCase();
}

// Same header/footer drawing as inventory/inventoryReportPdf.js — reused
// verbatim per the dataviz skill's "one system" rule. The charts themselves
// aren't rasterized into this PDF (no canvas-capture dependency in this
// app); "Print" on the analytics page prints the charts natively instead —
// this export covers the same underlying numbers as flattened tables.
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

  return y + 40;
}

function drawSectionTitle(doc, y, title) {
  const marginX = 40;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(title, marginX, y);
  return y + 12;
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

function tableSection(doc, y, { title, head, body, emptyLabel }) {
  const marginX = 40;
  let cursor = drawSectionTitle(doc, y, title);

  if (body.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text(emptyLabel, marginX, cursor + 10);
    return cursor + 26;
  }

  autoTable(doc, {
    startY: cursor + 4,
    margin: { left: marginX, right: marginX },
    head: [head],
    body,
    theme: 'grid',
    styles: {
      font: 'helvetica', fontSize: 8.5, cellPadding: 5, overflow: 'linebreak',
    },
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
  });

  return doc.lastAutoTable.finalY + 22;
}

export function generateInventoryAnalyticsPdf({
  analytics, schoolName, logoDataUrl, from, to,
}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const { summary, lowStockItems, byStatus, byRequestedItem, byCategory, trend } = analytics;

  let y = drawReportHeader(doc, {
    schoolName,
    logoDataUrl,
    title: 'Inventory Analytics',
    scopeLines: [`${formatDate(from)} – ${formatDate(to)}`],
  });

  y = drawSummaryStats(doc, y, [
    { label: 'Requests', value: String(summary.totalRequests) },
    { label: 'Issued', value: summary.totalIssuedQty.toLocaleString() },
    { label: 'Restocked', value: summary.totalRestockedQty.toLocaleString() },
    { label: 'Low stock', value: `${summary.lowStockCount} of ${summary.totalItems}` },
  ]);

  y = tableSection(doc, y, {
    title: 'Low stock — reorder soon',
    head: ['Item', 'Category', 'In stock', 'Reorder level'],
    body: lowStockItems.map((i) => [i.name, i.category, `${i.currentStockQty} ${i.unit}`, `${i.reorderLevel} ${i.unit}`]),
    emptyLabel: 'No items are at or below their reorder level.',
  });

  y = tableSection(doc, y, {
    title: 'Requests by status',
    head: ['Status', 'Count'],
    body: byStatus.map((s) => [s.label, String(s.count)]),
    emptyLabel: 'No requests recorded for this period.',
  });

  y = tableSection(doc, y, {
    title: 'Most requested items',
    head: ['Item', 'Quantity requested', 'Requests'],
    body: byRequestedItem.map((i) => [i.name, i.quantity.toLocaleString(), String(i.count)]),
    emptyLabel: 'No requests recorded for this period.',
  });

  y = tableSection(doc, y, {
    title: 'Issued vs restocked by category',
    head: ['Category', 'Issued', 'Restocked'],
    body: byCategory.map((c) => [c.label, c.issuedQty.toLocaleString(), c.restockedQty.toLocaleString()]),
    emptyLabel: 'No stock movements recorded for this period.',
  });

  tableSection(doc, y, {
    title: 'Daily movement',
    head: ['Date', 'Issued', 'Restocked', 'Cumulative issued', 'Cumulative restocked'],
    body: trend.map((t) => [
      formatDate(t.date), t.issuedQty.toLocaleString(), t.restockedQty.toLocaleString(),
      t.cumulativeIssuedQty.toLocaleString(), t.cumulativeRestockedQty.toLocaleString(),
    ]),
    emptyLabel: 'No stock movements recorded for this period.',
  });

  drawFooter(doc);

  doc.save(`inventory-analytics-${from}-to-${to}.pdf`);
}
