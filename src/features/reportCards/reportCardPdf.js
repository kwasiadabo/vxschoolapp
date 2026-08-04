import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDateOrDash, formatDateTime } from '../../lib/formatDate';

// Small self-contained helpers mirroring assessment/markSheetPdf.js's
// drawing primitives (which themselves mirror financials/reportPdf.js) —
// kept local per this codebase's established convention of duplicating these
// small jsPDF primitives per feature folder rather than sharing a util.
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

const PROMOTION_LABELS = {
  PROMOTED: 'Promoted',
  REPEATED: 'Repeated',
  NOT_APPLICABLE: 'Not applicable',
};

function drawReportHeader(doc, {
  schoolName, schoolAddress, schoolPhone, logoDataUrl, title, scopeLines, photoDataUrl,
}) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 40;
  const logoFormat = logoDataUrl ? imageFormatFromDataUrl(logoDataUrl) : null;
  const photoFormat = photoDataUrl ? imageFormatFromDataUrl(photoDataUrl) : null;
  const textX = logoFormat ? marginX + 52 : marginX;

  let y = 50;
  if (logoFormat) {
    try {
      doc.addImage(logoDataUrl, logoFormat, marginX, y - 28, 40, 40);
    } catch {
      // Malformed/unsupported image — skip it rather than break the export.
    }
  }
  if (photoFormat) {
    try {
      doc.addImage(photoDataUrl, photoFormat, pageWidth - marginX - 50, y - 28, 50, 50);
    } catch {
      // Same fallback as the logo.
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text(schoolName || 'School', textX, y);

  if (schoolAddress || schoolPhone) {
    y += 13;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text([schoolAddress, schoolPhone].filter(Boolean).join('  ·  '), textX, y);
  }

  y += 20;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text(title, textX, y);

  y += 17;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(100, 116, 139);
  scopeLines.filter(Boolean).forEach((line) => {
    doc.text(line, textX, y);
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
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(stat.value, x, y + 15);
  });

  return y + 34;
}

function drawRemarksBlock(doc, y, lines) {
  const marginX = 40;
  let cursorY = y;
  lines.forEach(({ label, value }) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(`${label}:`, marginX, cursorY);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    const wrapped = doc.splitTextToSize(value || '—', doc.internal.pageSize.getWidth() - marginX * 2 - 110);
    doc.text(wrapped, marginX + 110, cursorY);
    cursorY += Math.max(14, wrapped.length * 12);
  });
  return cursorY + 10;
}

function drawSignatureLines(doc, y, signatureDataUrl) {
  const marginX = 40;
  const pageWidth = doc.internal.pageSize.getWidth();
  const lineWidth = (pageWidth - marginX * 2 - 30) / 2;
  const headteacherLineX = pageWidth - marginX - lineWidth;

  doc.setDrawColor(150, 150, 150);
  doc.line(marginX, y, marginX + lineWidth, y);
  doc.line(headteacherLineX, y, pageWidth - marginX, y);

  const signatureFormat = signatureDataUrl ? imageFormatFromDataUrl(signatureDataUrl) : null;
  if (signatureFormat) {
    try {
      doc.addImage(signatureDataUrl, signatureFormat, headteacherLineX + lineWidth / 2 - 30, y - 26, 60, 22);
    } catch {
      // Malformed/unsupported image — skip it rather than break the export.
    }
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text("Class Teacher's Signature", marginX, y + 12);
  doc.text("Headteacher's Signature", headteacherLineX, y + 12);
}

function drawPageFooter(doc, status) {
  const marginX = 40;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(120);
  doc.text(
    `Generated ${formatDateTime(new Date())} — ${status === 'PUBLISHED' ? 'Published' : 'Draft'}`,
    marginX,
    doc.internal.pageSize.getHeight() - 24,
  );
}

function drawOneReportCard(doc, {
  reportCard, schoolName, schoolAddress, schoolPhone, logoDataUrl, className, termName, academicYearName,
  caWeight, examWeight, promotedToClassName, photoDataUrl, signatureDataUrl,
}) {
  const marginX = 40;
  const {
    student, subjects, activityDomains, isEarlyYears, attendance, position, classSize, aggregateScore,
    conduct, interest, classTeacherRemark, headteacherRemark, promotionStatus, nextTermStartDate, status,
  } = reportCard;

  let y = drawReportHeader(doc, {
    schoolName,
    schoolAddress,
    schoolPhone,
    logoDataUrl,
    photoDataUrl,
    title: 'Report Card',
    scopeLines: [
      [className, termName, academicYearName].filter(Boolean).join('  ·  '),
      `${student.fullName}${student.studentNumber ? `  (${student.studentNumber})` : ''}`,
    ],
  });

  const caLabel = `${Math.round((caWeight ?? 0.3) * 100)}%`;
  const examLabel = `${Math.round((examWeight ?? 0.7) * 100)}%`;

  // Nursery/KG: no position/aggregate — nothing numeric to rank.
  y = drawSummaryStats(doc, y, isEarlyYears ? [
    { label: 'No. on roll', value: String(classSize) },
    { label: 'Attendance', value: attendance.totalDaysRecorded > 0 ? `${attendance.present} / ${attendance.totalDaysRecorded}` : '—' },
  ] : [
    { label: 'Position', value: position === null ? '—' : String(position) },
    { label: 'No. on roll', value: String(classSize) },
    { label: 'Attendance', value: attendance.totalDaysRecorded > 0 ? `${attendance.present} / ${attendance.totalDaysRecorded}` : '—' },
    { label: 'Aggregate', value: aggregateScore === null ? '—' : aggregateScore.toFixed(1) },
  ]);

  if (isEarlyYears) {
    const rows = [];
    (activityDomains || []).forEach((group) => {
      group.activities.forEach((activity, index) => {
        rows.push([index === 0 ? group.domain : '', activity.name, activity.pending ? 'Not yet rated' : (activity.ratingLabel || '—')]);
      });
    });
    autoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX },
      head: [['Domain', 'Activity', 'Rating']],
      body: rows,
      theme: 'grid',
      styles: { font: 'helvetica', fontSize: 9, cellPadding: 5 },
      headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    });
  } else {
    const rows = subjects.map((s) => (s.pending
      ? [s.subjectName, 'Marks not yet confirmed', '', '', '', '']
      : [
        s.subjectName, s.caScaled.toFixed(1), s.examScaled.toFixed(1), s.totalScore.toFixed(1), s.grade || '—', s.remark || '—',
      ]));

    autoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX },
      head: [['Subject', caLabel, examLabel, '100%', 'Grade', 'Remark']],
      body: rows,
      theme: 'grid',
      styles: { font: 'helvetica', fontSize: 9, cellPadding: 5 },
      headStyles: { fillColor: [30, 41, 59], textColor: 255 },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right' },
      },
    });
  }

  let cursorY = doc.lastAutoTable.finalY + 20;
  cursorY = drawRemarksBlock(doc, cursorY, [
    { label: 'Conduct', value: conduct },
    { label: 'Interest', value: interest },
    {
      label: 'Promotion',
      value: `${PROMOTION_LABELS[promotionStatus] || '—'}${promotionStatus === 'PROMOTED' && promotedToClassName ? ` to ${promotedToClassName}` : ''}`,
    },
    { label: "Class Teacher's Remark", value: classTeacherRemark },
    { label: "Headteacher's Remark", value: headteacherRemark },
    { label: 'Next Term Starts', value: formatDateOrDash(nextTermStartDate) },
  ]);

  drawSignatureLines(doc, cursorY + 20, signatureDataUrl);
  drawPageFooter(doc, status);
}

// reportCards: array of the payloads returned by generate/class-summary
// endpoints. One page per report card — bulk downloads produce a single
// combined multi-page PDF (friendliest for printing a whole class as a
// stack), per the same file the single-student page also uses.
export function generateReportCardsPdf({
  reportCards, schoolName, schoolAddress, schoolPhone, logoDataUrl, className, termName, academicYearName,
  caWeight, examWeight, promotedToClassName, photoDataUrls, signatureDataUrl,
}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });

  reportCards.forEach((reportCard, index) => {
    if (index > 0) doc.addPage();
    drawOneReportCard(doc, {
      reportCard,
      schoolName,
      schoolAddress,
      schoolPhone,
      logoDataUrl,
      className,
      termName,
      academicYearName,
      caWeight,
      examWeight,
      promotedToClassName,
      photoDataUrl: photoDataUrls ? photoDataUrls.get(reportCard.student.id) : null,
      signatureDataUrl,
    });
  });

  const fileParts = reportCards.length === 1
    ? ['report-card', slugify(reportCards[0].student.fullName), slugify(className), slugify(termName)]
    : ['report-cards', slugify(className), slugify(termName)];
  doc.save(`${fileParts.filter(Boolean).join('-')}.pdf`);
}
