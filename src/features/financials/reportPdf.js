import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDate, formatDateTime } from '../../lib/formatDate';
import { PAYMENT_METHOD_LABELS } from './paymentMethods';
import { buildStatementEntries } from './statementEntries';

// jsPDF's standard fonts can't render the ₵ glyph, so reports use the "GHS"
// prefix instead — same convention as the bill PDF export.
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

// Shared header: logo + school name (left), report title + scope (right of
// that), a divider, then hands back the y to start the summary stats at.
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

// A row of small stat tiles (label above value), evenly spaced across the
// content width — the PDF equivalent of the on-screen .report-summary-grid.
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

export function generateBillsReportPdf({
  bills, summary, schoolName, logoDataUrl, academicYearName, termName, scopeLabel,
}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const marginX = 40;

  let y = drawReportHeader(doc, {
    schoolName,
    logoDataUrl,
    title: 'Bills Report',
    scopeLines: [[academicYearName, termName, scopeLabel].filter(Boolean).join('  ·  ')],
  });

  if (summary) {
    y = drawSummaryStats(doc, y, [
      { label: 'Total bills', value: String(bills.length) },
      { label: 'Billed students', value: String(summary.billedStudents) },
      { label: 'Confirmed total', value: formatAmount(summary.confirmedPesewas) },
      { label: 'Arrears', value: formatAmount(summary.totalArrearsPesewas) },
    ]);
  }

  const rows = bills.map((bill, index) => [
    index + 1,
    `${bill.Student?.fullName || '—'}`,
    bill.Student?.studentNumber || '—',
    bill.classInfo ? [bill.classInfo.levelName, bill.classInfo.className].filter(Boolean).join(' — ') : '—',
    formatAmount(bill.totalPesewas),
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [['#', 'Student', 'Student No.', 'Class', 'Total']],
    body: rows,
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 9, cellPadding: 6 },
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    columnStyles: { 0: { cellWidth: 24 }, 4: { halign: 'right' } },
  });

  drawFooter(doc);

  const fileParts = ['bills-report', slugify(academicYearName), slugify(termName)].filter(Boolean);
  doc.save(`${fileParts.join('-')}.pdf`);
}

export function generatePaymentsReportPdf({
  payments, totalPesewas, schoolName, logoDataUrl, from, to, scopeLabel,
}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const marginX = 40;

  let y = drawReportHeader(doc, {
    schoolName,
    logoDataUrl,
    title: 'Fee Payments Report',
    scopeLines: [[`${formatDate(from)} – ${formatDate(to)}`, scopeLabel].filter(Boolean).join('  ·  ')],
  });

  y = drawSummaryStats(doc, y, [
    { label: 'Payments', value: String(payments.length) },
    { label: 'Total collected', value: formatAmount(totalPesewas) },
  ]);

  const rows = payments.map((payment, index) => [
    index + 1,
    formatDate(payment.paidDate),
    `${payment.Student?.fullName || '—'}${payment.Student?.studentNumber ? ` (${payment.Student.studentNumber})` : ''}`,
    payment.classInfo ? [payment.classInfo.levelName, payment.classInfo.className].filter(Boolean).join(' — ') : '—',
    payment.receiptNumber,
    PAYMENT_METHOD_LABELS[payment.method] || payment.method,
    formatAmount(payment.amountPesewas),
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [['#', 'Date', 'Student', 'Class', 'Receipt No.', 'Method', 'Amount']],
    body: rows,
    foot: [['', '', '', '', '', 'Total', formatAmount(totalPesewas)]],
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 9, cellPadding: 6 },
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    footStyles: {
      fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 10,
    },
    columnStyles: { 0: { cellWidth: 24 }, 6: { halign: 'right' } },
  });

  drawFooter(doc);

  doc.save(`fee-payments-report-${from}-to-${to}.pdf`);
}

export function generateStudentStatementPdf({
  student, bills, payments, openingBalancePesewas, closingBalancePesewas, schoolName, logoDataUrl, from, to,
}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const marginX = 40;

  const studentLabel = student ? `${student.fullName} (${student.studentNumber})` : '';

  let y = drawReportHeader(doc, {
    schoolName,
    logoDataUrl,
    title: 'Student Financial Statement',
    scopeLines: [
      [studentLabel, student?.classLabel].filter(Boolean).join('  ·  '),
      `${formatDate(from)} – ${formatDate(to)}`,
    ],
  });

  y = drawSummaryStats(doc, y, [
    { label: 'Balance b/f', value: formatAmount(openingBalancePesewas) },
    { label: 'Billed', value: formatAmount(bills.reduce((sum, b) => sum + b.totalPesewas, 0)) },
    { label: 'Paid', value: formatAmount(payments.reduce((sum, p) => sum + p.amountPesewas, 0)) },
    { label: 'Balance c/f', value: formatAmount(closingBalancePesewas) },
  ]);

  const entries = buildStatementEntries(bills, payments, openingBalancePesewas);
  const rows = [
    [formatDate(from), 'Balance brought forward', '—', '—', formatAmount(openingBalancePesewas)],
    ...entries.map((entry) => [
      formatDate(entry.date),
      entry.description,
      entry.debitPesewas ? formatAmount(entry.debitPesewas) : '—',
      entry.creditPesewas ? formatAmount(entry.creditPesewas) : '—',
      formatAmount(entry.balancePesewas),
    ]),
  ];

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [['Date', 'Description', 'Bill (Dr)', 'Payment (Cr)', 'Balance']],
    body: rows,
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 9, cellPadding: 6 },
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    columnStyles: {
      2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' },
    },
  });

  drawFooter(doc);

  doc.save(`statement-${slugify(student?.studentNumber || student?.fullName)}-${from}-to-${to}.pdf`);
}

export function generateDebtorsReportPdf({
  debtors, totalOutstandingPesewas, schoolName, logoDataUrl, scopeLabel,
}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const marginX = 40;

  let y = drawReportHeader(doc, {
    schoolName,
    logoDataUrl,
    title: 'Debtors Report',
    scopeLines: [scopeLabel || 'All classes'],
  });

  y = drawSummaryStats(doc, y, [
    { label: 'Debtors', value: String(debtors.length) },
    { label: 'Total billed', value: formatAmount(debtors.reduce((sum, d) => sum + d.billedPesewas, 0)) },
    { label: 'Total paid', value: formatAmount(debtors.reduce((sum, d) => sum + d.paidPesewas, 0)) },
    { label: 'Total outstanding', value: formatAmount(totalOutstandingPesewas) },
  ]);

  const rows = debtors.map((d, index) => [
    index + 1,
    `${d.student.fullName} (${d.student.studentNumber})`,
    d.classInfo ? [d.classInfo.levelName, d.classInfo.className].filter(Boolean).join(' — ') : '—',
    `${d.student.emergencyContactName || '—'} · ${d.student.emergencyContactPhone || '—'}`,
    [...new Set(d.parents.map((p) => p.email).filter(Boolean))].join(', ') || '—',
    formatAmount(d.billedPesewas),
    formatAmount(d.paidPesewas),
    formatAmount(d.balancePesewas),
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [['#', 'Student', 'Class', 'Emergency contact', 'Parent email', 'Billed', 'Paid', 'Balance']],
    body: rows,
    foot: [['', '', '', '', 'Total', formatAmount(debtors.reduce((sum, d) => sum + d.billedPesewas, 0)), formatAmount(debtors.reduce((sum, d) => sum + d.paidPesewas, 0)), formatAmount(totalOutstandingPesewas)]],
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 9, cellPadding: 6 },
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    footStyles: {
      fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 10,
    },
    columnStyles: {
      0: { cellWidth: 24 }, 5: { halign: 'right' }, 6: { halign: 'right' }, 7: { halign: 'right' },
    },
  });

  drawFooter(doc);

  doc.save(`debtors-report-${slugify(scopeLabel || 'all')}.pdf`);
}
