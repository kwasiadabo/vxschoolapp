import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDate, formatDateTime } from '../../lib/formatDate';
import { PAYMENT_METHOD_LABELS } from '../financials/paymentMethods';
import { CATEGORY_LABELS, SEVERITY_LABELS, STATUS_LABELS as INCIDENT_STATUS_LABELS, ACTION_TYPE_LABELS } from '../incidents/constants';
import { OUTCOME_LABELS, VACCINE_LABELS } from '../health/constants';

// jsPDF's standard fonts can't render the ₵ glyph, so reports use the "GHS"
// prefix instead — same convention as every other *Pdf.js export in this app.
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

// Unlike every other *Pdf.js export (school logo + title only), this
// document is about one specific student, so its header leads with the
// student's own photo and name — the school logo/name is still shown, just
// smaller and above, for context rather than as the headline.
function drawStudentHeader(doc, {
  schoolName, logoDataUrl, studentPhotoDataUrl, studentName, scopeLines,
}) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 40;
  const logoFormat = logoDataUrl ? imageFormatFromDataUrl(logoDataUrl) : null;

  let y = 40;
  if (logoFormat) {
    try {
      doc.addImage(logoDataUrl, logoFormat, marginX, y - 14, 22, 22);
    } catch {
      // Malformed/unsupported image — skip it rather than break the export.
    }
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(100, 116, 139);
  doc.text(schoolName || 'School', logoFormat ? marginX + 30 : marginX, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Student Full History', pageWidth - marginX, y, { align: 'right' });

  y += 34;
  const photoFormat = studentPhotoDataUrl ? imageFormatFromDataUrl(studentPhotoDataUrl) : null;
  const textX = photoFormat ? marginX + 60 : marginX;
  if (photoFormat) {
    try {
      doc.addImage(studentPhotoDataUrl, photoFormat, marginX, y - 6, 48, 48);
    } catch {
      // Malformed/unsupported image — skip it rather than break the export.
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text(studentName, textX, y + 14);

  let lineY = y + 32;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(100, 116, 139);
  scopeLines.filter(Boolean).forEach((line) => {
    doc.text(line, textX, lineY);
    lineY += 13;
  });

  const bottom = Math.max(y + 48, lineY) + 14;
  doc.setDrawColor(226, 232, 240);
  doc.line(marginX, bottom, pageWidth - marginX, bottom);

  return bottom + 24;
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

// Guards against a section title landing in the last few points of a page
// with no room for even one table row beneath it.
function ensureSpace(doc, y, needed = 70) {
  const pageHeight = doc.internal.pageSize.getHeight();
  if (y > pageHeight - needed) {
    doc.addPage();
    return 50;
  }
  return y;
}

function drawSectionTitle(doc, y, title) {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(15, 23, 42);
  doc.text(title, 40, y);
  return y + 16;
}

function drawTableSection(doc, y, { title, head, body, foot }) {
  if (body.length === 0) return y;
  const marginX = 40;
  let cursor = ensureSpace(doc, y);
  cursor = drawSectionTitle(doc, cursor, title);

  autoTable(doc, {
    startY: cursor,
    margin: { left: marginX, right: marginX },
    head: [head],
    body,
    foot: foot || undefined,
    theme: 'grid',
    styles: {
      font: 'helvetica', fontSize: 8.5, cellPadding: 5,
    },
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    footStyles: {
      fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 9,
    },
  });

  return doc.lastAutoTable.finalY + 26;
}

export function generateStudentFullHistoryPdf({
  history, schoolName, logoDataUrl, studentPhotoDataUrl,
}) {
  const {
    profile, classHistory, finance, academics, attendance, health, incidents,
  } = history;

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });

  let y = drawStudentHeader(doc, {
    schoolName,
    logoDataUrl,
    studentPhotoDataUrl,
    studentName: profile.fullName,
    scopeLines: [
      profile.studentNumber,
      profile.currentClassAssignment?.Class
        ? [profile.currentClassAssignment.Class.Level?.name, profile.currentClassAssignment.Class.name].filter(Boolean).join(' — ')
        : null,
    ],
  });

  y = drawTableSection(doc, y, {
    title: 'Admission & class history',
    head: ['Academic year', 'Class'],
    body: classHistory.map((c) => [c.academicYearName, c.className || '—']),
  });

  const billRows = finance.bills.map((bill) => [
    formatDate(bill.confirmedAt), `${bill.Term?.name || '—'} fees`, formatAmount(bill.totalPesewas), '—',
  ]);
  const paymentRows = finance.payments.map((payment) => [
    formatDate(payment.paidDate),
    `Payment · ${PAYMENT_METHOD_LABELS[payment.method] || payment.method}`,
    '—',
    formatAmount(payment.amountPesewas),
  ]);
  y = drawTableSection(doc, y, {
    title: `Billing & payments — balance ${formatAmount(finance.balancePesewas)}`,
    head: ['Date', 'Description', 'Billed', 'Paid'],
    body: [...billRows, ...paymentRows],
  });

  if (academics) {
    y = drawTableSection(doc, y, {
      title: 'Academics — every confirmed exam score',
      head: ['Term', 'Subject', 'Class', 'Score', 'Grade'],
      body: academics.allScores.map((s) => [s.label, s.subjectName, s.classLabel || '—', s.totalScore, s.grade || '—']),
    });
  }

  if (attendance) {
    y = drawTableSection(doc, y, {
      title: `Attendance — ${attendance.summary.present} present, ${attendance.summary.late} late, ${attendance.summary.absent} absent (${attendance.summary.totalDaysRecorded} days recorded)`,
      head: ['Academic year', 'Term', 'Present', 'Late', 'Absent'],
      body: attendance.byTerm.map((t) => [t.academicYearName, t.termName, t.present, t.late, t.absent]),
    });
  }

  if (health) {
    y = drawTableSection(doc, y, {
      title: 'Sick bay visits',
      head: ['Date', 'Reason', 'Outcome'],
      body: health.sickBayVisits.map((v) => [formatDateTime(v.visitedAt), v.reason, OUTCOME_LABELS[v.outcome] || v.outcome]),
    });
    y = drawTableSection(doc, y, {
      title: 'Medication given',
      head: ['Date', 'Medication', 'Dosage'],
      body: health.medicationLogs.map((m) => [formatDateTime(m.administeredAt), m.medicationName, m.dosage]),
    });
    y = drawTableSection(doc, y, {
      title: 'Immunizations',
      head: ['Date', 'Vaccine', 'Dose'],
      body: health.immunizations.map((i) => [
        formatDate(i.administeredDate), VACCINE_LABELS[i.vaccine] || i.otherVaccineName || i.vaccine, i.doseNumber || '—',
      ]),
    });
  }

  if (incidents) {
    y = drawTableSection(doc, y, {
      title: 'Incidents',
      head: ['Date', 'Category', 'Severity', 'Status', 'Action'],
      body: incidents.map((incident) => [
        formatDate(incident.incidentDate),
        CATEGORY_LABELS[incident.category] || incident.category,
        SEVERITY_LABELS[incident.severity] || incident.severity,
        INCIDENT_STATUS_LABELS[incident.status] || incident.status,
        incident.actionType ? (ACTION_TYPE_LABELS[incident.actionType] || incident.actionType) : '—',
      ]),
    });
  }

  drawFooter(doc);

  doc.save(`full-history-${slugify(profile.studentNumber || profile.fullName)}.pdf`);
}
