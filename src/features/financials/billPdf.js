import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDate, formatDateTime } from '../../lib/formatDate';
import { buildDisplayItems } from './billItems';

// jsPDF's standard fonts can't render the ₵ glyph, so bills use the "GHS"
// prefix instead of the app's usual formatGHS() output.
function formatAmount(amountPesewas) {
  if (amountPesewas === null || amountPesewas === undefined) return '—';
  return `GHS ${(amountPesewas / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function slugify(value) {
  return String(value || '').trim().replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '');
}

const KIND_LABELS = { BANK: 'Bank', MOBILE_MONEY: 'Mobile money' };

function imageFormatFromDataUrl(dataUrl) {
  const match = /^data:image\/(png|jpe?g|webp)/i.exec(dataUrl || '');
  if (!match) return null;
  const ext = match[1].toLowerCase();
  if (ext === 'jpg' || ext === 'jpeg') return 'JPEG';
  return ext.toUpperCase();
}

// Fetches an image (e.g. the school logo) and returns it as a base64 data
// URL, since jsPDF's addImage needs the raw bytes, not a URL.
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

// One page per student, each a self-contained itemized bill (arrears always
// gets its own row, even when it's zero) — designed to be printed and
// handed out or filed.
export function generateClassBillsPdf({
  bills, schoolName, logoDataUrl, levelName, className, academicYearName, termName, paymentAccounts,
}) {
  if (!bills || bills.length === 0) return;

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 40;
  const classLabel = [levelName, className].filter(Boolean).join(' — ') || '—';
  const logoFormat = logoDataUrl ? imageFormatFromDataUrl(logoDataUrl) : null;
  const headerTextX = logoFormat ? marginX + 52 : marginX;

  bills.forEach((bill, index) => {
    if (index > 0) doc.addPage();

    let y = 50;
    if (logoFormat) {
      try {
        doc.addImage(logoDataUrl, logoFormat, marginX, y - 28, 40, 40);
      } catch {
        // Malformed/unsupported image — skip it rather than break the export.
      }
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text(schoolName || 'School', headerTextX, y);

    y += 20;
    doc.setDrawColor(200);
    doc.line(marginX, y, pageWidth - marginX, y);

    y += 26;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('Student Bill', marginX, y);

    y += 22;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    const studentLabel = 'Student: ';
    doc.text(studentLabel, marginX, y);
    doc.setFont('helvetica', 'bold');
    doc.text(bill.Student?.fullName || '—', marginX + doc.getTextWidth(studentLabel), y);
    doc.setFont('helvetica', 'normal');
    doc.text(`Student No.: ${bill.Student?.studentNumber || '—'}`, pageWidth / 2, y);

    y += 16;
    doc.text(`Class: ${classLabel}`, marginX, y);
    doc.text(`Status: ${bill.status === 'CONFIRMED' ? 'Confirmed' : 'Provisional'}`, pageWidth / 2, y);

    // Falls back to the batch-level academicYearName/termName (all pages
    // same year/term, e.g. a class bill run) but prefers the bill's own
    // AcademicYear/Term — needed when a single PDF spans bills from
    // different years/terms (e.g. a parent's full bill history for one
    // student).
    const billAcademicYearName = bill.AcademicYear?.name || academicYearName;
    if (billAcademicYearName) {
      y += 16;
      doc.text(`Academic Year: ${billAcademicYearName}`, marginX, y);
    }

    // bill.Term is null for a MONTHLY bill — periodLabel ("March 2026") is
    // always populated for both cycles, a better fallback than the
    // batch-level termName (blank in monthly mode).
    const billTermName = bill.Term?.name || bill.periodLabel || termName;
    if (billTermName) {
      y += 16;
      doc.text(`Term: ${billTermName}`, marginX, y);
    }

    if (bill.confirmedAt) {
      y += 16;
      doc.text(`Confirmed: ${formatDate(bill.confirmedAt)}`, marginX, y);
    }

    y += 14;

    const rows = buildDisplayItems(bill).map((row) => [row.label, row.type, formatAmount(row.amountPesewas)]);

    // Total is emitted as the table's foot row, so it always lands directly
    // beneath the item figures rather than floating elsewhere on the page.
    autoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX },
      head: [['Fee item', 'Type', 'Amount']],
      body: rows,
      foot: [['', 'Total', formatAmount(bill.totalPesewas)]],
      theme: 'grid',
      styles: { font: 'helvetica', fontSize: 10, cellPadding: 6 },
      headStyles: { fillColor: [30, 41, 59], textColor: 255 },
      footStyles: {
        fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 11,
      },
      columnStyles: { 2: { halign: 'right' } },
      didParseCell: (data) => {
        if (data.section === 'body' && data.row.raw[1] === 'Arrears') {
          data.cell.styles.textColor = [180, 83, 9];
          data.cell.styles.fontStyle = 'bold';
        }
        if (data.section === 'body' && data.row.raw[1] === 'Discount') {
          data.cell.styles.textColor = [21, 128, 61];
          data.cell.styles.fontStyle = 'bold';
        }
      },
    });

    if (bill.status === 'CONFIRMED' && paymentAccounts?.length > 0) {
      let payY = doc.lastAutoTable.finalY + 24;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text('Pay to', marginX, payY);
      payY += 14;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      paymentAccounts.forEach((account) => {
        const kindLabel = [KIND_LABELS[account.kind], account.bankName].filter(Boolean).join(' — ');
        const holderSuffix = account.accountName ? ` (${account.accountName})` : '';
        doc.setFont('helvetica', 'bold');
        doc.text(account.name, marginX, payY);
        doc.setFont('helvetica', 'normal');
        doc.text(`${kindLabel} · ${account.accountNumber}${holderSuffix}`, marginX + doc.getTextWidth(`${account.name}  `), payY);
        payY += 13;
      });
    }
  });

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

  const fileParts = ['bills', slugify(className), slugify(termName)].filter(Boolean);
  doc.save(`${fileParts.join('-')}.pdf`);
}
