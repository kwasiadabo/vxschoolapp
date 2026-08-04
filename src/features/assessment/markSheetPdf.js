import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDateTime } from '../../lib/formatDate';

// Small self-contained helpers mirroring financials/reportPdf.js's drawing
// primitives exactly (same visual output across every report in the app) —
// kept local rather than cross-imported from the financials feature, since
// they're module-private there and a mark sheet has no other reason to
// depend on billing code.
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

export function generateMarkSheetPdf({
  students, className, subjectName, termName, academicYearName, teacherName, schoolName, logoDataUrl,
}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const marginX = 40;

  let y = drawReportHeader(doc, {
    schoolName,
    logoDataUrl,
    title: 'Mark Sheet',
    scopeLines: [
      [className, subjectName, termName, academicYearName].filter(Boolean).join('  ·  '),
      teacherName ? `Teacher: ${teacherName}` : null,
    ],
  });

  const scored = students.filter((s) => s.totalScore !== null);
  if (scored.length > 0) {
    const totals = scored.map((s) => s.totalScore);
    const average = totals.reduce((sum, v) => sum + v, 0) / totals.length;
    y = drawSummaryStats(doc, y, [
      { label: 'Students', value: String(students.length) },
      { label: 'Marked', value: String(scored.length) },
      { label: 'Class average', value: average.toFixed(1) },
      { label: 'Highest', value: Math.max(...totals).toFixed(1) },
    ]);
  }

  const rows = students.map((s) => [
    s.position ?? '—',
    s.fullName,
    s.studentNumber || '—',
    s.classworkScaled === null ? '—' : s.classworkScaled.toFixed(1),
    s.examScaled === null ? '—' : s.examScaled.toFixed(1),
    s.totalScore === null ? '—' : s.totalScore.toFixed(1),
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [['Pos.', 'Student', 'Student No.', 'Classwork (30)', 'Exam (70)', 'Total (100)']],
    body: rows,
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 9, cellPadding: 6 },
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    columnStyles: {
      0: { cellWidth: 32, halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right' },
    },
  });

  drawFooter(doc);

  const fileParts = [
    'mark-sheet', slugify(className), slugify(subjectName), slugify(termName), slugify(academicYearName),
  ].filter(Boolean);
  doc.save(`${fileParts.join('-')}.pdf`);
}
