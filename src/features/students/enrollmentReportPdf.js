import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDate, formatDateTime } from '../../lib/formatDate';

const STATUS_LABELS = {
  ACTIVE: 'Active', TRANSFERRED: 'Transferred', WITHDRAWN: 'Withdrawn', GRADUATED: 'Graduated',
};
const ADMISSION_STAGE_LABELS = {
  ENROLLED: 'Enrolled', CLASS_ASSIGNED: 'Admitted', ADMITTED: 'Fully admitted',
};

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

export function generateEnrollmentReportPdf({
  students, schoolName, logoDataUrl, from, to,
}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const marginX = 40;

  const y = drawReportHeader(doc, {
    schoolName,
    logoDataUrl,
    title: 'Enrollment Report',
    scopeLines: [`Admission date ${formatDate(from)} – ${formatDate(to)}  ·  ${students.length} student${students.length === 1 ? '' : 's'}`],
  });

  const rows = students.map((student, index) => [
    index + 1,
    student.studentNumber,
    student.fullName,
    student.gender === 'MALE' ? 'Male' : 'Female',
    formatDate(student.dateOfBirth),
    formatDate(student.admissionDate),
    ADMISSION_STAGE_LABELS[student.admissionStage],
    STATUS_LABELS[student.status],
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [['#', 'Student #', 'Name', 'Gender', 'DoB', 'Admission date', 'Admission stage', 'Status']],
    body: rows,
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 5 },
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    columnStyles: { 0: { cellWidth: 20 } },
  });

  drawFooter(doc);

  doc.save(`enrollment-report-${from}-to-${to}.pdf`);
}
