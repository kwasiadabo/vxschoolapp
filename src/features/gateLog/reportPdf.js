import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDateTime } from '../../lib/formatDate';

function slugify(value) {
  return String(value || '').trim().replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '');
}

function imageFormatFromDataUrl(dataUrl) {
  const match = /^data:image\/(png|jpe?g|webp)/i.exec(dataUrl || '');
  if (!match) return null;
  const ext = match[1].toLowerCase();
  if (ext === 'jpg' || ext === 'jpeg') return 'JPEG';
  return ext.toUpperCase();
}

// Same header/table/footer shape as accounting/reportPdf.js's generic
// generator (kept as its own copy rather than a shared import — the two
// feature folders don't otherwise depend on each other, and that one
// hardcodes an "accounting-" filename prefix this report shouldn't carry).
function drawReportHeader(doc, {
  schoolName, logoDataUrl, title, scopeLines, logoSize = 64,
}) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 40;
  const centerX = pageWidth / 2;
  const logoFormat = logoDataUrl ? imageFormatFromDataUrl(logoDataUrl) : null;
  const logoWidth = logoSize * 1.56;

  let y = 28;
  if (logoFormat) {
    try {
      doc.addImage(logoDataUrl, logoFormat, centerX - logoWidth / 2, y, logoWidth, logoSize);
    } catch {
      // Malformed/unsupported image — skip it rather than break the export.
    }
    y += logoSize + 8;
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
  (scopeLines || []).filter(Boolean).forEach((line) => {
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

// One table, optional summary stats above it — the Daily Report's whole
// shape, so no section headings/multi-table support is needed here (unlike
// accounting's generator, which covers several multi-section reports).
export function generateGateLogReportPdf({
  title, schoolName, logoDataUrl, scopeLines, summaryStats, head, rows, filenameParts,
}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const marginX = 40;

  let y = drawReportHeader(doc, {
    schoolName, logoDataUrl, title, scopeLines,
  });

  if (summaryStats?.length) {
    y = drawSummaryStats(doc, y, summaryStats);
  }

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head,
    body: rows,
    theme: 'grid',
    styles: {
      font: 'helvetica', fontSize: 9, cellPadding: 6,
    },
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
  });

  drawFooter(doc);

  const filename = (filenameParts || []).map(slugify).filter(Boolean).join('-') || 'gate-log-report';
  doc.save(`${filename}.pdf`);
}
