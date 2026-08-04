import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDateTime } from '../../lib/formatDate';

// jsPDF's standard fonts can't render the ₵ glyph, so reports use the "GHS"
// prefix instead — same convention as financials/reportPdf.js.
export function formatAmount(amountPesewas) {
  if (amountPesewas === null || amountPesewas === undefined) return '—';
  return `GHS ${(amountPesewas / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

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

// Same header shape as financials/reportPdf.js's drawReportHeader (kept as
// a separate copy rather than a shared import — the two feature folders
// don't otherwise depend on each other, and this is the only place either
// one needs it).
function drawReportHeader(doc, {
  schoolName, logoDataUrl, title, scopeLines, logoSize = 64,
}) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 40;
  const centerX = pageWidth / 2;
  const logoFormat = logoDataUrl ? imageFormatFromDataUrl(logoDataUrl) : null;
  // logoSize stays the box's height (callers like payslipPdf.js tune it) —
  // width is derived wider than tall so logos aren't squeezed into a square.
  const logoWidth = logoSize * 1.56;

  // Top edge fixed regardless of logoSize (a bigger logo grows downward,
  // not upward) — callers that also frame the page (payslipPdf.js) size
  // their frame's top padding to clear this fixed position.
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

function drawSectionHeading(doc, y, text) {
  const marginX = 40;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(text, marginX, y);
  return y + 14;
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

// Generic multi-section tabular report generator — every accounting report
// (Trial Balance, Income Statement, Balance Sheet, Cash Flow, AP Aging,
// Journal Register, Cash Account Statement, Payroll Register, Fixed Asset
// Register, Budget vs Actual) is shaped as "a header, optional summary
// stats, then one or more headed tables" so one function covers all of
// them instead of a bespoke generator per report.
//
// sections: [{ heading?, head: string[][], rows: (string|number)[][], columnStyles?, didParseCell? }]
// `frame`: opt-in only (payslipPdf.js is the sole caller today) — draws a
// quiet border around the whole header+table block, so it isn't just the
// autoTable grid lines floating under an unbordered header. Every other
// report keeps its current look since they don't pass it.
export function generateAccountingReportPdf({
  title, schoolName, logoDataUrl, scopeLines, summaryStats, sections, filenameParts, mode = 'download', frame = false,
  logoSize,
}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const marginX = 40;
  // Clears the header logo's fixed top edge (drawReportHeader draws it at
  // y=28 regardless of logoSize) with a few pt to spare.
  const frameTop = 18;

  let y = drawReportHeader(doc, {
    schoolName, logoDataUrl, title, scopeLines, ...(logoSize ? { logoSize } : {}),
  });

  if (summaryStats?.length) {
    y = drawSummaryStats(doc, y, summaryStats);
  }

  sections.forEach((section) => {
    if (section.heading) {
      y = drawSectionHeading(doc, y, section.heading);
    }
    autoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX },
      head: section.head,
      body: section.rows,
      theme: 'grid',
      styles: {
        font: 'helvetica', fontSize: 9, cellPadding: 6,
      },
      headStyles: { fillColor: [30, 41, 59], textColor: 255 },
      columnStyles: section.columnStyles || {},
      didParseCell: section.didParseCell,
    });
    y = doc.lastAutoTable.finalY + 20;
  });

  if (frame) {
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(1);
    doc.rect(marginX, frameTop, doc.internal.pageSize.getWidth() - marginX * 2, y - frameTop - 4);
  }

  drawFooter(doc);

  const filename = ['accounting', ...(filenameParts || []).map(slugify)].filter(Boolean).join('-');
  if (mode === 'view') {
    window.open(doc.output('bloburl'), '_blank');
    return;
  }
  doc.save(`${filename}.pdf`);
}
