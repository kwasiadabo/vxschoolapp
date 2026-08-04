import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDate, formatDateTime } from '../../lib/formatDate';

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

// Shared header: logo + school name (left), report title + scope, a divider,
// then hands back the y to start the summary stats at — same shape as
// financials/reportPdf.js's drawReportHeader.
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

const STAFF_TYPE_LABELS = {
  TEACHING: 'Teaching',
  NON_TEACHING: 'Non-Teaching',
};

const STATUS_LABELS = {
  ACTIVE: 'Active',
  SEPARATED: 'Separated',
};

export function generateStaffListReportPdf({
  staff, schoolName, logoDataUrl, scopeLabel,
}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const marginX = 40;

  const activeCount = staff.filter((m) => m.status === 'ACTIVE').length;
  const separatedCount = staff.filter((m) => m.status === 'SEPARATED').length;

  let y = drawReportHeader(doc, {
    schoolName,
    logoDataUrl,
    title: 'Staff List Report',
    scopeLines: [scopeLabel || 'All staff'],
  });

  y = drawSummaryStats(doc, y, [
    { label: 'Total staff', value: String(staff.length) },
    { label: 'Active', value: String(activeCount) },
    { label: 'Separated', value: String(separatedCount) },
  ]);

  const rows = staff.map((member, index) => [
    index + 1,
    member.fullName,
    member.position,
    STAFF_TYPE_LABELS[member.staffType] || member.staffType,
    STATUS_LABELS[member.status] || member.status,
    formatDate(member.dateHired),
    [member.phone, member.email].filter(Boolean).join(' / ') || '—',
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [['#', 'Name', 'Position', 'Type', 'Status', 'Date hired', 'Phone / Email']],
    body: rows,
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 9, cellPadding: 6 },
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    columnStyles: { 0: { cellWidth: 24 } },
  });

  drawFooter(doc);

  doc.save(`staff-list-report-${slugify(scopeLabel || 'all')}.pdf`);
}
