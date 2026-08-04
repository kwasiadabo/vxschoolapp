import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDateTime } from '../../lib/formatDate';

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

// Same header/footer shape as staff/staffListReportPdf.js#drawReportHeader —
// one system across the app's report PDFs rather than a new layout per page.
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

export function generateClassListReportPdf({
  classGroups, schoolName, logoDataUrl, scopeLabel, mode = 'download',
}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const marginX = 40;
  const pageHeight = doc.internal.pageSize.getHeight();

  let y = drawReportHeader(doc, {
    schoolName,
    logoDataUrl,
    title: 'Class List',
    scopeLines: [scopeLabel],
  });
  y += 12;

  classGroups.forEach((group) => {
    // A class heading needs room for itself plus at least one row below it —
    // start a fresh page rather than leaving an orphaned heading at the
    // bottom of the current one.
    if (y > pageHeight - 100) {
      doc.addPage();
      y = 50;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(`${group.levelName} — ${group.className} (${group.students.length})`, marginX, y);
    y += 10;

    autoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX },
      head: [['#', 'Student', 'Student #', 'Gender']],
      body: group.students.map((student, index) => [
        index + 1,
        student.fullName,
        student.studentNumber,
        student.gender || '—',
      ]),
      theme: 'grid',
      styles: { font: 'helvetica', fontSize: 9, cellPadding: 5 },
      headStyles: { fillColor: [30, 41, 59], textColor: 255 },
      columnStyles: { 0: { cellWidth: 24 } },
    });

    const finalY = doc.lastAutoTable.finalY;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text(`Total: ${group.students.length} student${group.students.length === 1 ? '' : 's'}`, marginX, finalY + 16);
    y = finalY + 34;
  });

  drawFooter(doc);

  if (mode === 'view') {
    window.open(doc.output('bloburl'), '_blank');
    return;
  }
  doc.save(`class-lists-${slugify(scopeLabel || 'report')}.pdf`);
}
