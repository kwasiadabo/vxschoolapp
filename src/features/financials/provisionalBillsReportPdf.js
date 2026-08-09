import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDateOrDash, formatDateTime } from '../../lib/formatDate';

// Same header/footer/section-heading shape as students/promotionPdf.js and
// students/admissionPaymentsReportPdf.js — kept as its own copy rather than
// a shared import, per this codebase's convention of one small PDF module
// per feature.
function formatAmount(amountPesewas) {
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

function drawReportHeader(doc, { schoolName, logoDataUrl, title, scopeLines }) {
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

function drawBillsListingTable(doc, y, bills, totalPesewas) {
  const marginX = 40;
  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [['#', 'Class', 'Student', 'Generated', 'Total']],
    body: bills.map((bill, index) => [
      String(index + 1),
      bill.classInfo ? [bill.classInfo.levelName, bill.classInfo.className].filter(Boolean).join(' — ') : '—',
      `${bill.Student?.fullName || '—'}${bill.Student?.studentNumber ? ` (${bill.Student.studentNumber})` : ''}`,
      formatDateOrDash(bill.createdAt),
      formatAmount(bill.totalPesewas),
    ]),
    foot: [['', '', '', 'Total', formatAmount(totalPesewas)]],
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 5 },
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    footStyles: {
      fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 9,
    },
    columnStyles: { 0: { cellWidth: 20 }, 4: { halign: 'right' } },
  });
  return doc.lastAutoTable.finalY;
}

// Header + summary stats + "By class" breakdown + the full sorted listing —
// same shape as students/promotionPdf.js#generatePromotionBatchPdf.
export function generateProvisionalBillsReportPdf({
  bills, byClass, totalPesewas, schoolName, logoDataUrl, scopeLabel, filenameParts,
}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const marginX = 40;

  let y = drawReportHeader(doc, {
    schoolName,
    logoDataUrl,
    title: 'Provisional Bills Report',
    scopeLines: [scopeLabel],
  });

  y = drawSummaryStats(doc, y, [
    { label: 'Provisional bills', value: String(bills.length) },
    { label: 'Classes', value: String(byClass.length) },
    { label: 'Total billed', value: formatAmount(totalPesewas) },
  ]);

  y = drawSectionHeading(doc, y, 'By class');
  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [['Class', 'Bills', 'Total']],
    body: byClass.map((row) => [row.label, String(row.count), formatAmount(row.totalPesewas)]),
    foot: [['Total', String(bills.length), formatAmount(totalPesewas)]],
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 9, cellPadding: 6 },
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    footStyles: {
      fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 9,
    },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' } },
  });
  y = doc.lastAutoTable.finalY + 20;

  y = drawSectionHeading(doc, y, 'All provisional bills');
  drawBillsListingTable(doc, y, bills, totalPesewas);

  drawFooter(doc);

  const fileParts = ['provisional-bills', ...(filenameParts || [])].filter(Boolean).map(slugify);
  doc.save(`${fileParts.join('-')}.pdf`);
}

// Just the listing table (respecting whatever search filter is active on
// screen) — a lighter export than the full report above, triggered by the
// "Export" button next to the listing's own search box rather than the
// modal-level "Download PDF" (which always exports the unfiltered report).
export function generateProvisionalBillsListPdf({
  bills, totalPesewas, schoolName, logoDataUrl, scopeLabel, filenameParts,
}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });

  let y = drawReportHeader(doc, {
    schoolName,
    logoDataUrl,
    title: 'Provisional Bills',
    scopeLines: [scopeLabel],
  });

  y = drawSummaryStats(doc, y, [
    { label: 'Bills', value: String(bills.length) },
    { label: 'Total billed', value: formatAmount(totalPesewas) },
  ]);

  drawBillsListingTable(doc, y, bills, totalPesewas);

  drawFooter(doc);

  const fileParts = ['provisional-bills-list', ...(filenameParts || [])].filter(Boolean).map(slugify);
  doc.save(`${fileParts.join('-')}.pdf`);
}
