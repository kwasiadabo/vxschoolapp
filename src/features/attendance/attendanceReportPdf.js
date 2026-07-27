import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { MONTHS, formatDateTime } from '../../lib/formatDate';

// Small self-contained helpers mirroring assessment/markSheetPdf.js's
// drawing primitives — kept local per this codebase's established
// convention of duplicating these small jsPDF primitives per feature
// folder rather than sharing a util.
export async function loadImageAsDataUrl(url) {
  if (!url) return null;
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const blob = await response.blob();
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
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

function shortDate(dateStr) {
  const [, month, day] = dateStr.split('-').map(Number);
  return `${day} ${MONTHS[month - 1]}`;
}

const ICONS = { PRESENT: '✓', ABSENT: '✗' };

function drawReportHeader(doc, {
  schoolName, logoDataUrl, title, scopeLines,
}) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 40;
  const logoFormat = logoDataUrl ? imageFormatFromDataUrl(logoDataUrl) : null;
  const textX = logoFormat ? marginX + 52 : marginX;

  let y = 50;
  if (logoFormat) {
    try {
      doc.addImage(logoDataUrl, logoFormat, marginX, y - 28, 40, 40);
    } catch {
      // Malformed/unsupported image — skip it rather than break the export.
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text(schoolName || 'School', textX, y);

  y += 22;
  doc.setFontSize(17);
  doc.text(title, textX, y);

  y += 18;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(100, 116, 139);
  scopeLines.filter(Boolean).forEach((line) => {
    doc.text(line, textX, y);
    y += 13;
  });

  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  doc.text(`Legend: ${ICONS.PRESENT} Present   ${ICONS.ABSENT} Absent`, textX, y);

  y += 12;
  doc.setDrawColor(226, 232, 240);
  doc.line(marginX, y, pageWidth - marginX, y);

  return y + 20;
}

function drawFooter(doc, summaryLine) {
  const marginX = 40;
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(120);
    doc.text(
      `Generated ${formatDateTime(new Date())} — ${summaryLine} — Page ${i} of ${pageCount}`,
      marginX,
      doc.internal.pageSize.getHeight() - 24,
    );
  }
}

export function generateAttendanceReportPdf({
  dates, rows, className, termName, academicYearName, schoolName, logoDataUrl,
}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4', orientation: dates.length > 10 ? 'landscape' : 'portrait' });
  const marginX = 40;

  const y = drawReportHeader(doc, {
    schoolName,
    logoDataUrl,
    title: 'Attendance Report',
    scopeLines: [[className, termName, academicYearName].filter(Boolean).join('  ·  ')],
  });

  const head = [['Student', ...dates.map(shortDate), 'Present', 'Absent']];
  const body = rows.map((row) => [
    row.student.fullName,
    ...dates.map((d) => (row.statusesByDate[d] ? ICONS[row.statusesByDate[d]] : '—')),
    String(row.counts.PRESENT),
    String(row.counts.ABSENT),
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head,
    body,
    theme: 'grid',
    styles: {
      font: 'helvetica', fontSize: 8, cellPadding: 4, halign: 'center',
    },
    columnStyles: { 0: { halign: 'left' } },
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
  });

  drawFooter(doc, `${rows.length} student${rows.length === 1 ? '' : 's'} — ${dates.length} day${dates.length === 1 ? '' : 's'} recorded`);

  const fileParts = ['attendance-report', slugify(className), slugify(termName), slugify(academicYearName)];
  doc.save(`${fileParts.filter(Boolean).join('-')}.pdf`);
}
