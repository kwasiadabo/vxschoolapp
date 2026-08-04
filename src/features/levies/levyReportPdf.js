import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDate, formatDateTime } from '../../lib/formatDate';
import { PAYMENT_METHOD_LABELS } from '../financials/paymentMethods';

const STATUS_LABELS = { PAID: 'Paid', PARTIAL: 'Partial', UNPAID: 'Unpaid' };

// jsPDF's standard fonts can't render the ₵ glyph, so reports use the "GHS"
// prefix instead — same convention as financials/reportPdf.js.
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

export function generateLevyCollectionReportPdf({
  levy, rows, summary, schoolName, logoDataUrl,
}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const marginX = 40;

  let y = drawReportHeader(doc, {
    schoolName,
    logoDataUrl,
    title: `${levy?.name || 'Levy'} — Collection Report`,
    scopeLines: [levy?.description || null],
  });

  y = drawSummaryStats(doc, y, [
    { label: 'Expected', value: formatAmount(summary?.totalExpectedPesewas) },
    { label: 'Collected', value: formatAmount(summary?.totalCollectedPesewas) },
    { label: 'Outstanding', value: formatAmount(summary?.totalOutstandingPesewas) },
    { label: 'Collection rate', value: `${summary?.collectionRatePercent ?? 0}%` },
  ]);

  const tableRows = rows.map((row, index) => [
    index + 1,
    `${row.student.fullName} (${row.student.studentNumber})`,
    row.classInfo ? [row.classInfo.levelName, row.classInfo.className].filter(Boolean).join(' — ') : '—',
    formatAmount(row.owedPesewas),
    formatAmount(row.paidPesewas),
    formatAmount(Math.max(0, row.balancePesewas)),
    STATUS_LABELS[row.status] || row.status,
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [['#', 'Student', 'Class', 'Owed', 'Paid', 'Balance', 'Status']],
    body: tableRows,
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 9, cellPadding: 6 },
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    columnStyles: {
      0: { cellWidth: 24 }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' },
    },
  });

  drawFooter(doc);

  doc.save(`levy-collection-${slugify(levy?.name || 'report')}.pdf`);
}

export function generateLevyPaymentsReportPdf({
  payments, totalPesewas, schoolName, logoDataUrl, from, to, scopeLabel,
}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const marginX = 40;

  let y = drawReportHeader(doc, {
    schoolName,
    logoDataUrl,
    title: 'Levy Collections Report',
    scopeLines: [[`${formatDate(from)} – ${formatDate(to)}`, scopeLabel].filter(Boolean).join('  ·  ')],
  });

  y = drawSummaryStats(doc, y, [
    { label: 'Payments', value: String(payments.length) },
    { label: 'Total collected', value: formatAmount(totalPesewas) },
  ]);

  const rows = payments.map((payment, index) => [
    index + 1,
    formatDate(payment.paidDate),
    payment.Levy?.name || '—',
    `${payment.Student?.fullName || '—'}${payment.Student?.studentNumber ? ` (${payment.Student.studentNumber})` : ''}`,
    payment.classInfo ? [payment.classInfo.levelName, payment.classInfo.className].filter(Boolean).join(' — ') : '—',
    payment.receiptNumber,
    PAYMENT_METHOD_LABELS[payment.method] || payment.method,
    formatAmount(payment.amountPesewas),
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [['#', 'Date', 'Levy', 'Student', 'Class', 'Receipt No.', 'Method', 'Amount']],
    body: rows,
    foot: [['', '', '', '', '', '', 'Total', formatAmount(totalPesewas)]],
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 9, cellPadding: 6 },
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    footStyles: {
      fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 10,
    },
    columnStyles: { 0: { cellWidth: 24 }, 7: { halign: 'right' } },
  });

  drawFooter(doc);

  doc.save(`levy-payments-report-${from}-to-${to}.pdf`);
}

export function generateLevyPeriodReportPdf({
  levy, report, schoolName, logoDataUrl,
}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const marginX = 40;

  const periodLabel = report
    ? [`${formatDate(report.periodStart)} – ${formatDate(report.periodEnd)}`, report.term?.name].filter(Boolean).join('  ·  ')
    : '';

  let y = drawReportHeader(doc, {
    schoolName,
    logoDataUrl,
    title: `${levy?.name || 'Levy'} — Period Report`,
    scopeLines: [periodLabel],
  });

  const summary = report?.summary;
  y = drawSummaryStats(doc, y, [
    { label: 'Expected', value: formatAmount(summary?.totalExpectedPesewas) },
    { label: 'Collected', value: formatAmount(summary?.totalCollectedPesewas) },
    { label: 'Outstanding', value: formatAmount(summary?.totalOutstandingPesewas) },
    { label: 'Collection rate', value: `${summary?.collectionRatePercent ?? 0}%` },
  ]);

  const defaulters = report?.defaulters || [];
  const payments = report?.payments || [];

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Defaulters', marginX, y);
  y += 8;

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [['#', 'Student', 'Class', 'Owed', 'Paid', 'Balance', 'Status']],
    body: defaulters.map((row, index) => [
      index + 1,
      `${row.student.fullName} (${row.student.studentNumber})`,
      row.classInfo ? [row.classInfo.levelName, row.classInfo.className].filter(Boolean).join(' — ') : '—',
      formatAmount(row.owedPesewas),
      formatAmount(row.paidPesewas),
      formatAmount(Math.max(0, row.balancePesewas)),
      STATUS_LABELS[row.status] || row.status,
    ]),
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 9, cellPadding: 6 },
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    columnStyles: {
      0: { cellWidth: 24 }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' },
    },
  });

  let nextY = doc.lastAutoTable.finalY + 24;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Payments this period', marginX, nextY);
  nextY += 8;

  autoTable(doc, {
    startY: nextY,
    margin: { left: marginX, right: marginX },
    head: [['#', 'Date', 'Student', 'Amount', 'Method', 'Receipt']],
    body: payments.map((payment, index) => [
      index + 1,
      formatDate(payment.paidDate),
      `${payment.Student?.fullName || '—'}${payment.Student?.studentNumber ? ` (${payment.Student.studentNumber})` : ''}`,
      formatAmount(payment.amountPesewas),
      PAYMENT_METHOD_LABELS[payment.method] || payment.method,
      payment.receiptNumber,
    ]),
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 9, cellPadding: 6 },
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    columnStyles: { 0: { cellWidth: 24 }, 3: { halign: 'right' } },
  });

  drawFooter(doc);

  doc.save(`levy-period-report-${slugify(levy?.name || 'report')}-${report?.asOfDate || ''}.pdf`);
}
