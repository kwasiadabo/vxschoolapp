import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import QRCode from 'qrcode';
import { formatDateOrDash, formatDateTime } from '../../lib/formatDate';
import {
  getOnColor, hexToRgbArray, isValidHexColor, shadeColor,
} from '../../lib/colorContrast';
import { DEFAULT_BRAND_COLOR, DEFAULT_BRAND_COLOR_SECONDARY } from '../students/idCardTemplates/shared';
import { deriveStrengthsAndDeveloping, deriveSubjectsAverageRow, ordinal } from './reportCardInsights';
import {
  BEHAVIOR_PROGRESS_FIELDS, GENERAL_COMMENTS_FIELDS, LEARNING_BEHAVIOUR_FIELDS, GROWTH_MINDSET_FIELDS, EFFORT_SCHEME,
} from './behaviorFields';

// One fixed color per behavior-progress row (same order as
// BEHAVIOR_PROGRESS_FIELDS) — mirrors ReportCardDocument.jsx's
// BEHAVIOR_BAR_COLORS exactly, so the screen and PDF versions match.
const BEHAVIOR_BAR_COLORS = [
  '#22d3ee', '#facc15', '#c4b5fd', '#34d399', '#ec4899', '#fb923c',
  '#fda4af', '#3b82f6', '#bae6fd', '#a3a635', '#9ca3af', '#a78bfa',
];

const PROMOTION_LABELS = { PROMOTED: 'Promoted', REPEATED: 'Repeated' };

// Small self-contained helpers mirroring assessment/markSheetPdf.js's
// drawing primitives (which themselves mirror financials/billPdf.js) — kept
// local per this codebase's established convention of duplicating these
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

// Encodes a URL to the public verification page (not a raw JSON payload
// like the student ID card's QR) — this one is meant to be opened by any
// phone camera, not just this app's own scanner, so scanning it must land
// on a working webpage.
export async function buildReportCardQrDataUrl(reportCardId) {
  const url = `${window.location.origin}/verify/report-card/${reportCardId}`;
  return QRCode.toDataURL(url, { margin: 1, width: 240, color: { dark: '#0f172a', light: '#ffffff' } });
}

function ensureSpace(doc, y, needed, marginBottom = 60) {
  const pageHeight = doc.internal.pageSize.getHeight();
  if (y + needed > pageHeight - marginBottom) {
    doc.addPage();
    return 50;
  }
  return y;
}

function labelCell(text, opts = {}) {
  return {
    content: text,
    colSpan: opts.colSpan || 1,
    rowSpan: opts.rowSpan || 1,
    styles: { fontStyle: 'bold', fontSize: 6.3, textColor: [100, 116, 139] },
  };
}

function valueCell(text, opts = {}) {
  return {
    content: String(text),
    colSpan: opts.colSpan || 1,
    rowSpan: opts.rowSpan || 1,
    styles: { fontStyle: 'bold', fontSize: 7.8, textColor: [15, 23, 42] },
  };
}

function drawOneReportCard(doc, {
  reportCard, schoolName, schoolAddress, schoolPhone, schoolEmail, logoDataUrl, className, termName, academicYearName,
  caWeight, examWeight, gradeBands, bestAggregateSubjectCount, promotedToClassName, photoDataUrl, signatureDataUrl,
  qrDataUrl, history, primaryHex, secondaryHex,
}) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 40;
  const contentW = pageWidth - marginX * 2;
  const {
    student, subjects, activityDomains, isEarlyYears, attendance, position, classSize, aggregateScore,
    totalSubjects, subjectsPassed, subjectsFailed, bestAggregate, passMarkPercent,
    conduct, interest, classTeacherRemark, headteacherRemark, promotionStatus, nextTermStartDate, status,
    behaviorProgress, generalComments, learningBehaviourComments, growthMindsetComments,
  } = reportCard;

  const primaryRgb = hexToRgbArray(primaryHex);
  const secondaryRgb = hexToRgbArray(secondaryHex);
  const onPrimaryRgb = hexToRgbArray(getOnColor(primaryHex));
  const onSecondaryRgb = hexToRgbArray(getOnColor(secondaryHex));
  const tintRgb = hexToRgbArray(shadeColor(primaryHex, 92));
  const tintSecondaryRgb = hexToRgbArray(shadeColor(secondaryHex, 90));

  const logoFormat = logoDataUrl ? imageFormatFromDataUrl(logoDataUrl) : null;
  const photoFormat = photoDataUrl ? imageFormatFromDataUrl(photoDataUrl) : null;

  // Ribbon banner, top-right — a slanted-left rectangle (triangle + rect,
  // same two-shape technique as the diagonal decor elsewhere in this app),
  // filled solid with the school's primary color, holding the contact
  // lines actually available on this payload (no fabricated website field).
  const contactLines = [schoolAddress, schoolPhone, schoolEmail].filter(Boolean);
  if (contactLines.length > 0) {
    const ribbonH = contactLines.length * 11 + 10;
    const ribbonW = 230;
    const ribbonX = pageWidth - marginX - ribbonW;
    const slant = 16;
    doc.setFillColor(...primaryRgb);
    doc.triangle(ribbonX, 0, ribbonX + slant, 0, ribbonX, ribbonH, 'F');
    doc.rect(ribbonX + slant, 0, ribbonW - slant, ribbonH, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...onPrimaryRgb);
    let lineY = 13;
    contactLines.forEach((line) => {
      doc.text(line, pageWidth - marginX - 8, lineY, { align: 'right' });
      lineY += 11;
    });
  }

  // Header: circular logo + school name, top-left.
  let y = 32;
  const logoX = marginX;
  if (logoFormat) {
    try {
      doc.saveGraphicsState();
      doc.circle(logoX + 16, y, 16, null);
      doc.clip();
      doc.discardPath();
      doc.addImage(logoDataUrl, logoFormat, logoX, y - 16, 32, 32);
      doc.restoreGraphicsState();
    } catch {
      // Malformed/unsupported image — skip it rather than break the export.
    }
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...primaryRgb);
  const nameX = logoFormat ? logoX + 40 : logoX;
  doc.text(schoolName || 'School', nameX, y + 4, { maxWidth: pageWidth - marginX - nameX - 12 });

  y += 34;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(...primaryRgb);
  const title = 'Learner End-of-Term Report';
  doc.text(title, pageWidth / 2, y, { align: 'center' });
  const titleW = doc.getTextWidth(title);
  doc.setDrawColor(...primaryRgb);
  doc.setLineWidth(0.75);
  doc.line(pageWidth / 2 - titleW / 2, y + 2.5, pageWidth / 2 + titleW / 2, y + 2.5);

  y += 16;

  // Top info strip — a plain bordered grid (autoTable 'grid' theme), not
  // color-tinted like the rest of the document, matching the reference's
  // plain data-table look for this one section.
  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    body: [
      [
        labelCell('Academic Year'), valueCell(academicYearName || '—'),
        labelCell('Total Term Days'), valueCell(attendance.totalDaysRecorded || '—'),
        labelCell('Pass Mark'), valueCell(passMarkPercent !== null && passMarkPercent !== undefined ? `${passMarkPercent}%` : '—'),
      ],
      [
        labelCell('Term'), valueCell(termName || '—'),
        labelCell('School Reopens'), valueCell(formatDateOrDash(nextTermStartDate)),
        labelCell('No. on Roll'), valueCell(classSize),
      ],
    ],
    theme: 'grid',
    styles: {
      font: 'helvetica', cellPadding: 4, lineColor: [203, 213, 225], lineWidth: 0.75,
    },
  });
  y = doc.lastAutoTable.finalY + 8;

  // Student / attendance / subjects block — photo occupies a row-spanning
  // first column, drawn via didDrawCell once autoTable has computed that
  // cell's real position (rather than guessing coordinates by hand).
  const attendanceAnalysisLabel = labelCell('Attendance Analysis', { colSpan: 2 });
  attendanceAnalysisLabel.styles.halign = 'center';
  attendanceAnalysisLabel.styles.fillColor = tintRgb;
  const studentRows = [
    [{
      content: '', rowSpan: 5, styles: { cellWidth: 78 },
    }, labelCell('Student Name'), valueCell(student.fullName, { colSpan: 5 })],
    [labelCell('Admission No.'), valueCell(student.studentNumber || '—'), attendanceAnalysisLabel, labelCell('Total Subjects'), valueCell(isEarlyYears ? '—' : totalSubjects)],
    [labelCell('Class'), valueCell(className || '—'), labelCell('Times Present'), valueCell(attendance.present), labelCell('Subjects Passed'), valueCell(isEarlyYears || subjectsPassed === null ? '—' : subjectsPassed)],
    [
      labelCell('Total Score'),
      valueCell(isEarlyYears || aggregateScore === null ? '—' : `${aggregateScore.toFixed(2)} of ${subjects.filter((s) => !s.pending).length * 100}`),
      labelCell('Times Late'), valueCell(attendance.late),
      labelCell('Subjects Failed'), valueCell(isEarlyYears || subjectsFailed === null ? '—' : subjectsFailed),
    ],
    [
      labelCell('Attendance'), valueCell(attendance.totalDaysRecorded > 0 ? `${attendance.present} of ${attendance.totalDaysRecorded} days` : '—'),
      labelCell('Times Absent'), valueCell(attendance.absent),
      labelCell(bestAggregateSubjectCount ? `Best ${bestAggregateSubjectCount} Aggregate` : 'Best Aggregate'),
      valueCell(isEarlyYears || bestAggregate === null || bestAggregate === undefined ? '—' : bestAggregate),
    ],
  ];
  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    body: studentRows,
    theme: 'grid',
    styles: {
      font: 'helvetica', cellPadding: 4, lineColor: [203, 213, 225], lineWidth: 0.75, valign: 'middle',
    },
    didDrawCell: (data) => {
      if (data.row.index === 0 && data.column.index === 0 && data.cell.section === 'body') {
        if (photoFormat) {
          try {
            const pad = 3;
            doc.addImage(photoDataUrl, photoFormat, data.cell.x + pad, data.cell.y + pad, data.cell.width - pad * 2, data.cell.height - pad * 2);
          } catch {
            // Malformed/unsupported image — skip it rather than break the export.
          }
        }
      }
    },
  });
  y = doc.lastAutoTable.finalY + 10;

  // Subject table — quiet borders (matching the on-screen .report-card-
  // table), brand-tinted header, and an "Average Scores" summary row
  // (see deriveSubjectsAverageRow) highlighted with a heavier top border.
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
      headStyles: { fillColor: tintRgb, textColor: primaryRgb, fontStyle: 'bold', fontSize: 8.5 },
    });
    y = doc.lastAutoTable.finalY + 12;
  } else {
    const caLabel = `${Math.round((caWeight ?? 0.3) * 100)}%`;
    const examLabel = `${Math.round((examWeight ?? 0.7) * 100)}%`;
    const rows = subjects.map((s) => (s.pending
      ? [s.subjectName, 'Marks not yet confirmed', '', '', '', '', '', '']
      : [
        s.subjectName, s.caScaled.toFixed(0), s.examScaled.toFixed(0), s.totalScore.toFixed(2),
        s.grade || '—', s.remark || '—', s.effort || '—', s.classAverage ?? '—', s.rank ? ordinal(s.rank) : '—',
      ]));
    const averageRow = deriveSubjectsAverageRow(subjects, gradeBands);
    let averageRowIndex = -1;
    if (averageRow) {
      averageRowIndex = rows.length;
      rows.push([
        'Average Scores', averageRow.caScaled.toFixed(0), averageRow.examScaled.toFixed(0), averageRow.totalScore.toFixed(2),
        averageRow.grade || '—', averageRow.remark || '—', averageRow.effort || '—',
        averageRow.classAverage !== null ? averageRow.classAverage.toFixed(2) : '—', position ? ordinal(position) : '—',
      ]);
    }
    autoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX },
      head: [['Subject', caLabel, examLabel, 'Total', 'Grade', 'Remarks', 'Effort', 'Cls Avg', 'Rank']],
      body: rows,
      theme: 'grid',
      styles: {
        font: 'helvetica', fontSize: 8, cellPadding: 4, lineColor: [226, 232, 240], lineWidth: 0.75,
      },
      headStyles: {
        fillColor: primaryRgb, textColor: onPrimaryRgb, fontStyle: 'bold', fontSize: 7.5,
      },
      columnStyles: {
        1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 7: { halign: 'right' }, 8: { halign: 'right' },
      },
      didParseCell: (data) => {
        if (data.row.section === 'body' && data.row.index === averageRowIndex) {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.fillColor = tintRgb;
          data.cell.styles.lineWidth = { top: 1.5, bottom: 0.75, left: 0.75, right: 0.75 };
        }
      },
    });
    y = doc.lastAutoTable.finalY + 10;
  }

  // Promotion status bar.
  const promotionLabel = PROMOTION_LABELS[promotionStatus] || null;
  doc.setFillColor(...tintRgb);
  doc.rect(marginX, y - 10, contentW, 18, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Promotion Status  ${promotionLabel ? `${promotionLabel}${promotedToClassName ? ` to ${promotedToClassName}` : ''}` : 'Not applicable'}`, marginX + 8, y + 2);
  if (!isEarlyYears) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text(`Position: ${position ? `${ordinal(position)} of ${classSize}` : '—'}`, pageWidth - marginX - 8, y + 2, { align: 'right' });
  }
  y += 20;

  // Remark boxes — bordered, bold heading, italic body.
  const remarkBoxes = [
    { heading: "Class Teacher's Remarks", text: classTeacherRemark },
    { heading: "Head Teacher's Remark", text: headteacherRemark },
  ];
  if (conduct || interest) {
    remarkBoxes.push({ heading: null, text: [conduct && `Conduct: ${conduct}`, interest && `Interest: ${interest}`].filter(Boolean).join('   ') });
  }
  remarkBoxes.forEach(({ heading, text }) => {
    const wrapped = doc.splitTextToSize(text || '—', contentW - 16);
    const boxH = (heading ? 12 : 0) + wrapped.length * 10 + 10;
    y = ensureSpace(doc, y, boxH);
    doc.setDrawColor(203, 213, 225);
    doc.rect(marginX, y - 8, contentW, boxH, 'S');
    let textY = y + 2;
    if (heading) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(...primaryRgb);
      doc.text(heading.toUpperCase(), marginX + 8, textY);
      textY += 11;
    }
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(wrapped, marginX + 8, textY);
    y += boxH + 6;
  });

  // Learner Strengths & Areas for Improvement — derived automatically (see
  // reportCardInsights.js), not manually entered.
  if (!isEarlyYears) {
    const { strengths, developing } = deriveStrengthsAndDeveloping(subjects);
    if (strengths.length > 0 || developing.length > 0) {
      y = ensureSpace(doc, y, 20);
      doc.setFillColor(...primaryRgb);
      doc.rect(marginX, y - 10, contentW, 15, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...onPrimaryRgb);
      doc.text('LEARNER STRENGTHS & AREAS FOR IMPROVEMENT', marginX + 8, y);
      y += 10;
      autoTable(doc, {
        startY: y,
        margin: { left: marginX, right: marginX },
        body: [
          [labelCell('Areas of Strength'), valueCell(strengths.join(' · ') || '—')],
          [labelCell('Areas Developing'), valueCell(developing.join(' · ') || '—')],
        ],
        theme: 'grid',
        styles: {
          font: 'helvetica', cellPadding: 5, lineColor: [203, 213, 225], lineWidth: 0.75,
        },
        columnStyles: { 0: { cellWidth: 110 } },
      });
      y = doc.lastAutoTable.finalY + 12;
    }
  }

  // Bottom 3-column block: Grade Scheme / Signature + Effort Scheme /
  // Performance Chart + QR.
  if (!isEarlyYears) {
    y = ensureSpace(doc, y, 140);
    const colGap = 14;
    const colW = (contentW - colGap * 2) / 3;
    const col1X = marginX;
    const col2X = marginX + colW + colGap;
    const col3X = marginX + (colW + colGap) * 2;
    const barTop = y;

    // Takes an explicit top coordinate (rather than closing over one fixed
    // value) — the signature block pushes col2's own heading bar down
    // below col1/col3's, so each column needs to place its heading
    // independently instead of assuming a shared row.
    const drawBarHeading = (x, top, text) => {
      doc.setFillColor(...primaryRgb);
      doc.rect(x, top - 10, colW, 15, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(...onPrimaryRgb);
      doc.text(text.toUpperCase(), x + 6, top + 1);
    };

    let finalYCol1 = barTop;
    if (gradeBands?.length > 0) {
      drawBarHeading(col1X, barTop, 'Grade Scheme');
      autoTable(doc, {
        startY: barTop + 8,
        margin: { left: col1X, right: pageWidth - col1X - colW },
        tableWidth: colW,
        head: [['Score', 'Grade', 'Band']],
        body: gradeBands.map((band) => [`${band.minScore}-${band.maxScore}`, band.grade, band.remark]),
        theme: 'grid',
        styles: { font: 'helvetica', fontSize: 6.8, cellPadding: 2.5 },
        headStyles: { fillColor: tintRgb, textColor: [100, 116, 139], fontStyle: 'bold', fontSize: 6.5 },
        bodyStyles: { fillColor: [255, 255, 255] },
        alternateRowStyles: { fillColor: tintRgb },
      });
      finalYCol1 = doc.lastAutoTable.finalY;
    }

    // Signature sits in col2's own top band (aligned with col1/col3's
    // heading bars), then Effort Scheme's heading + table start below it —
    // giving the signature dedicated vertical space instead of sharing
    // col1/col3's barTop, which previously made the signature label
    // collide with the Effort Scheme heading bar drawn at the same y.
    const signatureFormat = signatureDataUrl ? imageFormatFromDataUrl(signatureDataUrl) : null;
    if (signatureFormat) {
      try {
        doc.addImage(signatureDataUrl, signatureFormat, col2X + colW / 2 - 30, barTop - 8, 60, 22);
      } catch {
        // Malformed/unsupported image — skip it rather than break the export.
      }
    }
    const sigLineY = barTop + 20;
    doc.setDrawColor(203, 213, 225);
    doc.line(col2X, sigLineY, col2X + colW, sigLineY);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text("HEADTEACHER'S SIGNATURE", col2X + colW / 2, sigLineY + 9, { align: 'center' });
    const col2BarTop = sigLineY + 24;
    drawBarHeading(col2X, col2BarTop, 'Effort Scheme');
    autoTable(doc, {
      startY: col2BarTop + 8,
      margin: { left: col2X, right: pageWidth - col2X - colW },
      tableWidth: colW,
      head: [['Grade', 'Meaning']],
      body: EFFORT_SCHEME.map((e) => [e.grade, e.label]),
      theme: 'grid',
      styles: { font: 'helvetica', fontSize: 6.8, cellPadding: 2.5 },
      headStyles: { fillColor: tintRgb, textColor: [100, 116, 139], fontStyle: 'bold', fontSize: 6.5 },
      columnStyles: { 0: { cellWidth: 24 } },
    });
    const finalYCol2 = doc.lastAutoTable.finalY;

    // Performance chart — bordered box with a fixed 0-1000 axis (so a
    // term's score is comparable term-to-term without the scale shifting)
    // and one bar per confirmed prior term.
    drawBarHeading(col3X, barTop, 'Performance Chart');
    const chartTop = barTop + 12;
    const chartH = 90;
    const chartMax = 1000;
    doc.setDrawColor(203, 213, 225);
    doc.rect(col3X, chartTop, colW, chartH, 'S');
    const axisX = col3X + 4;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6);
    doc.setTextColor(100, 116, 139);
    [1000, 800, 600, 400, 200, 0].forEach((tick, i) => {
      const tickY = chartTop + 6 + (i * (chartH - 12)) / 5;
      doc.text(String(tick), axisX, tickY + 2);
    });
    const plotX = col3X + 24;
    const plotW = colW - 28;
    const plotBottom = chartTop + chartH - 6;
    const plotTop = chartTop + 6;
    if (history && history.length > 0) {
      const barColW = plotW / history.length;
      history.forEach((h, i) => {
        const barH = Math.min(((h.totalScore || 0) / chartMax) * (plotBottom - plotTop), plotBottom - plotTop);
        const barX = plotX + i * barColW + barColW * 0.25;
        const barW = barColW * 0.5;
        doc.setFillColor(...primaryRgb);
        doc.rect(barX, plotBottom - barH, barW, Math.max(barH, 1), 'F');
        if (h.totalScore !== null) {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(6);
          doc.setTextColor(15, 23, 42);
          doc.text(h.totalScore.toFixed(0), barX + barW / 2, plotBottom - barH - 3, { align: 'center' });
        }
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6);
        doc.setTextColor(100, 116, 139);
        doc.text(h.termName, barX + barW / 2, chartTop + chartH + 8, { align: 'center' });
      });
    }
    let finalYCol3 = chartTop + chartH + 14;
    const qrFormat = qrDataUrl ? imageFormatFromDataUrl(qrDataUrl) : null;
    if (qrFormat) {
      try {
        doc.addImage(qrDataUrl, qrFormat, col3X + colW / 2 - 24, finalYCol3, 48, 48);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.5);
        doc.setTextColor(100, 116, 139);
        doc.text('Scan to verify', col3X + colW / 2, finalYCol3 + 56, { align: 'center' });
        finalYCol3 += 62;
      } catch {
        // Malformed/unsupported image — skip it rather than break the export.
      }
    }

    y = Math.max(finalYCol1, finalYCol2, finalYCol3) + 12;
  }

  // Behaviour Progress — 4-column bordered table (behaviour/progress x2),
  // one fixed color per row (BEHAVIOR_BAR_COLORS), matching the reference.
  if (!isEarlyYears) {
    const behaviorRows = BEHAVIOR_PROGRESS_FIELDS.filter(
      (f) => behaviorProgress && behaviorProgress[f.key] !== null && behaviorProgress[f.key] !== undefined,
    );
    if (behaviorRows.length > 0) {
      y = ensureSpace(doc, y, 30);
      doc.setFillColor(...primaryRgb);
      doc.rect(marginX, y - 10, contentW, 15, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...onPrimaryRgb);
      doc.text('BEHAVIOUR PROGRESS', marginX + 8, y);
      y += 10;

      const colorByKey = new Map(BEHAVIOR_PROGRESS_FIELDS.map((f, i) => [f.key, hexToRgbArray(BEHAVIOR_BAR_COLORS[i])]));
      const left = behaviorRows.slice(0, 6);
      const right = behaviorRows.slice(6, 12);
      const body = left.map((f, i) => [
        f.label, behaviorProgress[f.key], right[i] ? right[i].label : '', right[i] ? behaviorProgress[right[i].key] : null,
      ]);

      autoTable(doc, {
        startY: y,
        margin: { left: marginX, right: marginX },
        head: [['Behaviour', 'Progress', 'Behaviour', 'Progress']],
        body,
        theme: 'grid',
        styles: {
          font: 'helvetica', fontSize: 7.5, cellPadding: 4, lineColor: [226, 232, 240], lineWidth: 0.75, valign: 'middle',
        },
        headStyles: { fillColor: tintRgb, textColor: [100, 116, 139], fontStyle: 'bold', fontSize: 7 },
        columnStyles: { 1: { cellWidth: 110 }, 3: { cellWidth: 110 } },
        didParseCell: (data) => {
          if (data.section === 'body' && (data.column.index === 1 || data.column.index === 3)) {
            data.cell.text = [];
          }
        },
        didDrawCell: (data) => {
          if (data.section !== 'body' || (data.column.index !== 1 && data.column.index !== 3)) return;
          const rowIndex = data.row.index;
          const field = data.column.index === 1 ? left[rowIndex] : right[rowIndex];
          if (!field) return;
          const value = behaviorProgress[field.key];
          const trackX = data.cell.x + 3;
          const trackY = data.cell.y + data.cell.height / 2 - 3;
          const trackW = data.cell.width - 36;
          doc.setFillColor(226, 232, 240);
          doc.roundedRect(trackX, trackY, trackW, 6, 2, 2, 'F');
          doc.setFillColor(...colorByKey.get(field.key));
          doc.roundedRect(trackX, trackY, Math.max((value / 100) * trackW, 3), 6, 2, 2, 'F');
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(7);
          doc.setTextColor(15, 23, 42);
          doc.text(`${value}%`, trackX + trackW + 6, trackY + 5.5);
        },
      });
      y = doc.lastAutoTable.finalY + 12;
    }
  }

  // General Comments / Learning Behaviour / Growth Mindset — colored
  // section header, then each field as a colored label row directly
  // followed by an italic answer row.
  const commentSections = [
    ['General Comments', GENERAL_COMMENTS_FIELDS, generalComments, secondaryRgb, onSecondaryRgb, tintSecondaryRgb],
    ['Comments on Learning Behaviour', LEARNING_BEHAVIOUR_FIELDS, learningBehaviourComments, primaryRgb, onPrimaryRgb, tintRgb],
    ['Comments on Growth Mindset', GROWTH_MINDSET_FIELDS, growthMindsetComments, secondaryRgb, onSecondaryRgb, tintSecondaryRgb],
  ];
  commentSections.forEach(([title, fields, values, accentRgb, onAccentRgb, tintAccentRgb]) => {
    const rows = fields.filter((f) => values && values[f.key]);
    if (rows.length === 0) return;
    y = ensureSpace(doc, y, 30);
    doc.setFillColor(...accentRgb);
    doc.rect(marginX, y - 10, contentW, 15, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...onAccentRgb);
    doc.text(title.toUpperCase(), marginX + 8, y);
    y += 10;

    rows.forEach((f) => {
      const wrapped = doc.splitTextToSize(values[f.key], contentW - 16);
      const labelH = 13;
      const answerH = wrapped.length * 10 + 6;
      y = ensureSpace(doc, y, labelH + answerH);
      doc.setFillColor(...tintAccentRgb);
      doc.rect(marginX, y - 9, contentW, labelH, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(15, 23, 42);
      doc.text(f.label, marginX + 8, y);
      y += labelH;
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      doc.text(wrapped, marginX + 8, y);
      doc.setDrawColor(226, 232, 240);
      doc.line(marginX, y + answerH - 6, pageWidth - marginX, y + answerH - 6);
      y += answerH;
    });
    y += 6;
  });

  // Footer bar.
  y = ensureSpace(doc, y, 20);
  doc.setFillColor(...primaryRgb);
  doc.rect(marginX, y - 8, contentW, 16, 'F');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(...onPrimaryRgb);
  doc.text(`Generated ${formatDateTime(new Date())}`, marginX + 8, y + 1);
  doc.text(status === 'PUBLISHED' ? 'Published' : 'Draft — not yet published', pageWidth - marginX - 8, y + 1, { align: 'right' });
}

// reportCards: array of the payloads returned by generate/class-summary
// endpoints. One page per report card — bulk downloads produce a single
// combined multi-page PDF (friendliest for printing a whole class as a
// stack), per the same file the single-student page also uses.
// qrDataUrls/historyByStudent: Maps keyed by student.id, pre-loaded by the
// caller (same pattern as idCardPdf.js's qrDataUrls/photoDataUrls).
export function generateReportCardsPdf({
  reportCards, schoolName, schoolAddress, schoolPhone, schoolEmail, logoDataUrl, className, termName, academicYearName,
  caWeight, examWeight, gradeBands, bestAggregateSubjectCount, promotedToClassName, photoDataUrls, signatureDataUrl,
  brandColor, brandColorSecondary, qrDataUrls, historyByStudent,
}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const primaryHex = isValidHexColor(brandColor) ? brandColor : DEFAULT_BRAND_COLOR;
  const secondaryHex = isValidHexColor(brandColorSecondary) ? brandColorSecondary : DEFAULT_BRAND_COLOR_SECONDARY;

  reportCards.forEach((reportCard, index) => {
    if (index > 0) doc.addPage();
    drawOneReportCard(doc, {
      reportCard,
      schoolName,
      schoolAddress,
      schoolPhone,
      schoolEmail,
      logoDataUrl,
      className,
      termName,
      academicYearName,
      caWeight,
      examWeight,
      gradeBands,
      bestAggregateSubjectCount,
      promotedToClassName,
      photoDataUrl: photoDataUrls ? photoDataUrls.get(reportCard.student.id) : null,
      signatureDataUrl,
      qrDataUrl: qrDataUrls ? qrDataUrls.get(reportCard.student.id) : null,
      history: historyByStudent ? historyByStudent.get(reportCard.student.id) : null,
      primaryHex,
      secondaryHex,
    });
  });

  const fileParts = reportCards.length === 1
    ? ['report-card', slugify(reportCards[0].student.fullName), slugify(className), slugify(termName)]
    : ['report-cards', slugify(className), slugify(termName)];
  doc.save(`${fileParts.filter(Boolean).join('-')}.pdf`);
}
