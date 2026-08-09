import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDateTime } from '../../lib/formatDate';

// Same header/footer shape as accounting/reportPdf.js and financials/reportPdf.js
// — kept as its own copy rather than a shared import, per this codebase's
// convention of one small PDF module per feature.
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
  (scopeLines || []).filter(Boolean).forEach((line) => {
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

// One promotion run (batch): header + Promoted/Graduated/Skipped summary
// stats, a "By class" breakdown table, then the full student-by-student list
// — same shape as the on-screen "Promotion run detail" modal.
export function generatePromotionBatchPdf({
  schoolName, logoDataUrl, batch, byClass, items, filenameParts,
}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const marginX = 40;

  let y = drawReportHeader(doc, {
    schoolName,
    logoDataUrl,
    title: 'Promotion Run Detail',
    scopeLines: [
      `${batch.fromAcademicYear?.name || ''} → ${batch.toAcademicYear?.name || ''}`,
      formatDateTime(batch.createdAt),
      batch.runBy ? `Run by ${batch.runBy.fullName || batch.runBy.email}` : null,
    ],
  });

  y = drawSummaryStats(doc, y, [
    { label: 'Promoted', value: String(batch.promotedCount ?? 0) },
    { label: 'Graduated', value: String(batch.graduatedCount ?? 0) },
    { label: 'Skipped', value: String(batch.skippedCount ?? 0) },
  ]);

  y = drawSectionHeading(doc, y, 'By class');
  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [['Class', 'Level', 'Promoted', 'Graduated', 'Skipped']],
    body: byClass.map((row) => [
      row.className, row.levelName, String(row.promotedCount), String(row.graduatedCount), String(row.skippedCount),
    ]),
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 9, cellPadding: 6 },
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } },
  });
  y = doc.lastAutoTable.finalY + 20;

  y = drawSectionHeading(doc, y, 'Students');
  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [['#', 'Student', 'Student #', 'From', 'To', 'Outcome', 'Reason']],
    body: items.map((item, index) => [
      String(index + 1),
      item.studentName,
      item.studentNumber,
      item.fromClassName,
      item.toClassName || '—',
      item.outcome,
      item.skipReason || '—',
    ]),
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 5 },
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
  });

  drawFooter(doc);

  const filename = ['promotion-run', ...(filenameParts || []).map(slugify)].filter(Boolean).join('-');
  doc.save(`${filename}.pdf`);
}
