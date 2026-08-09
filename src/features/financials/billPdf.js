import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDateOrDash, formatDateTime } from '../../lib/formatDate';
import {
  getOnColor, hexToRgbArray, isValidHexColor, shadeColor,
} from '../../lib/colorContrast';
import { DEFAULT_BRAND_COLOR, DEFAULT_BRAND_COLOR_SECONDARY } from '../students/idCardTemplates';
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

const KIND_LABELS = { BANK: 'Bank accounts', MOBILE_MONEY: 'Mobile money' };
const KIND_ORDER = ['MOBILE_MONEY', 'BANK'];

function groupAccountsByKind(accounts) {
  const groups = new Map();
  (accounts || []).forEach((account) => {
    if (!groups.has(account.kind)) groups.set(account.kind, []);
    groups.get(account.kind).push(account);
  });
  return KIND_ORDER.filter((kind) => groups.has(kind)).map((kind) => ({ kind, accounts: groups.get(kind) }));
}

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

// One page per student, each a self-contained, school-branded invoice
// (arrears always gets its own row, even when it's zero) — designed to be
// printed and handed out or filed. Mirrors BillDocument.jsx's on-screen
// design: a diagonal two-tone decor (the school's own saved
// brandColor/brandColorSecondary), a colored title bar, a bordered fee
// table with a faint logo watermark, payment accounts grouped by kind, and
// a matching footer bar bookending the header decor.
export function generateClassBillsPdf({
  bills, schoolName, logoDataUrl, levelName, className, academicYearName, termName, paymentAccounts,
  schoolAddress, schoolPhone, schoolEmail, brandColor, brandColorSecondary,
}) {
  if (!bills || bills.length === 0) return;

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 40;
  const classLabel = [levelName, className].filter(Boolean).join(' — ') || '—';
  const logoFormat = logoDataUrl ? imageFormatFromDataUrl(logoDataUrl) : null;

  const primaryHex = isValidHexColor(brandColor) ? brandColor : DEFAULT_BRAND_COLOR;
  const secondaryHex = isValidHexColor(brandColorSecondary) ? brandColorSecondary : DEFAULT_BRAND_COLOR_SECONDARY;
  const primaryRgb = hexToRgbArray(primaryHex);
  const secondaryRgb = hexToRgbArray(secondaryHex);
  const onPrimaryRgb = hexToRgbArray(getOnColor(primaryHex));
  const tintRgb = hexToRgbArray(shadeColor(primaryHex, 88));
  const accountGroups = groupAccountsByKind(paymentAccounts);

  bills.forEach((bill, index) => {
    if (index > 0) doc.addPage();

    // Diagonal two-tone decor, top-right — same layered-triangle technique
    // as the Crest ID card template, verified against this project's jsPDF
    // version (doc.triangle 'F' fills cleanly).
    const decorW = 230;
    const decorH = 46;
    const decorX = pageWidth - marginX - decorW;
    doc.setFillColor(...secondaryRgb);
    doc.triangle(decorX + decorW * 0.2, 0, decorX + decorW, 0, decorX, decorH, 'F');
    doc.triangle(decorX + decorW, 0, decorX + decorW, decorH * 0.6, decorX, decorH, 'F');
    doc.setFillColor(...primaryRgb);
    doc.triangle(decorX + decorW * 0.55, 0, decorX + decorW, 0, decorX + decorW * 0.2, decorH, 'F');
    doc.triangle(decorX + decorW, 0, decorX + decorW, decorH, decorX + decorW * 0.2, decorH, 'F');

    const contactLine = [schoolAddress, [schoolPhone, schoolEmail].filter(Boolean).join('  ·  ')]
      .filter(Boolean);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...onPrimaryRgb);
    let contactY = 16;
    contactLine.forEach((line) => {
      doc.text(line, pageWidth - marginX, contactY, { align: 'right' });
      contactY += 10;
    });

    let y = 62;
    const headerTextX = logoFormat ? marginX + 40 : marginX;
    if (logoFormat) {
      try {
        doc.addImage(logoDataUrl, logoFormat, marginX, y - 24, 32, 32);
      } catch {
        // Malformed/unsupported image — skip it rather than break the export.
      }
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(...primaryRgb);
    const schoolNameW = pageWidth - marginX - headerTextX - 20;
    doc.text(doc.splitTextToSize(schoolName || 'School', schoolNameW), headerTextX, y - 6, { maxWidth: schoolNameW });

    y += 8;
    doc.setDrawColor(...primaryRgb);
    doc.setLineWidth(1.5);
    doc.line(marginX, y, pageWidth - marginX, y);

    // Title bar — a light tint of the school's primary color, echoing the
    // on-screen card's color-mix() title bar.
    y += 20;
    const billAcademicYearName = bill.AcademicYear?.name || academicYearName;
    const billTermName = bill.Term?.name || bill.periodLabel || termName;
    const titleText = `Invoice${billTermName ? ` — ${billTermName}` : ''}${billAcademicYearName ? ` ${billAcademicYearName}` : ''}`;
    doc.setFillColor(...tintRgb);
    doc.roundedRect(marginX, y - 14, pageWidth - marginX * 2, 22, 3, 3, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(titleText, pageWidth / 2, y + 2, { align: 'center' });

    y += 30;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(100, 116, 139);
    const issueDateLabel = 'Issue Date: ';
    doc.text(issueDateLabel, marginX, y);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(formatDateOrDash(bill.confirmedAt || bill.createdAt), marginX + doc.getTextWidth(issueDateLabel), y);

    y += 20;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    const studentLabel = 'Student: ';
    doc.text(studentLabel, marginX, y);
    doc.setFont('helvetica', 'bold');
    doc.text(bill.Student?.fullName || '—', marginX + doc.getTextWidth(studentLabel), y);
    doc.setFont('helvetica', 'normal');
    doc.text(`Student No.: ${bill.Student?.studentNumber || '—'}`, pageWidth / 2, y);

    y += 15;
    doc.text(`Class: ${classLabel}`, marginX, y);
    doc.text(`Status: ${bill.status === 'CONFIRMED' ? 'Confirmed' : 'Provisional'}`, pageWidth / 2, y);

    y += 20;

    const rows = buildDisplayItems(bill).map((row) => [row.label, formatAmount(row.amountPesewas)]);

    // Faint logo watermark behind the fee table, matching the on-screen
    // card's .bill-document-watermark.
    if (logoFormat) {
      try {
        const wmSize = 140;
        doc.setGState(new doc.GState({ opacity: 0.06 }));
        doc.addImage(logoDataUrl, logoFormat, pageWidth / 2 - wmSize / 2, y + 60, wmSize, wmSize);
        doc.setGState(new doc.GState({ opacity: 1 }));
      } catch {
        // Malformed/unsupported image — skip the watermark, not the export.
      }
    }

    // Total is emitted as the table's foot row, so it always lands directly
    // beneath the item figures rather than floating elsewhere on the page.
    autoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX },
      head: [['Item', 'Amount (GHS)']],
      body: rows,
      foot: [['Total Fees', formatAmount(bill.totalPesewas)]],
      theme: 'grid',
      styles: {
        font: 'helvetica', fontSize: 10, cellPadding: 6, lineColor: [226, 232, 240], lineWidth: 0.75,
      },
      headStyles: {
        fillColor: tintRgb, textColor: [100, 116, 139], fontStyle: 'bold', fontSize: 8.5,
      },
      footStyles: {
        fillColor: tintRgb, textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 11, lineWidth: { top: 1.5 }, lineColor: primaryRgb,
      },
      columnStyles: { 1: { halign: 'right' } },
      didParseCell: (data) => {
        if (data.section === 'body' && data.row.raw[0]?.startsWith('Arrears')) {
          data.cell.styles.textColor = [180, 83, 9];
          data.cell.styles.fontStyle = 'bold';
        }
        if (data.section === 'body' && /discount/i.test(data.row.raw[0] || '')) {
          data.cell.styles.textColor = [21, 128, 61];
          data.cell.styles.fontStyle = 'bold';
        }
      },
    });

    if (bill.status === 'CONFIRMED' && accountGroups.length > 0) {
      let payY = doc.lastAutoTable.finalY + 22;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      doc.text('PAYMENT DETAILS', marginX, payY);
      payY += 16;

      const colW = (pageWidth - marginX * 2) / accountGroups.length;
      accountGroups.forEach((group, groupIndex) => {
        const colX = marginX + groupIndex * colW;
        const chipLabel = KIND_LABELS[group.kind] || group.kind;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        const chipW = doc.getTextWidth(chipLabel) + 12;
        doc.setFillColor(...tintRgb);
        doc.roundedRect(colX, payY - 9, chipW, 14, 3, 3, 'F');
        doc.setTextColor(...primaryRgb);
        doc.text(chipLabel, colX + 6, payY + 1);

        let rowY = payY + 18;
        doc.setFontSize(9);
        group.accounts.forEach((account) => {
          doc.setFont('helvetica', 'bold');
          doc.setTextColor(15, 23, 42);
          doc.text(`${account.name}${account.bankName ? ` — ${account.bankName}` : ''}`, colX, rowY, { maxWidth: colW - 10 });
          rowY += 12;
          doc.setFont('helvetica', 'normal');
          doc.setTextColor(100, 116, 139);
          const holderSuffix = account.accountName ? ` (${account.accountName})` : '';
          doc.text(`${account.accountNumber}${holderSuffix}`, colX, rowY, { maxWidth: colW - 10 });
          rowY += 15;
        });
      });
    }

    // Footer bar — bookends the header decor, same two-tone split.
    const barY = pageHeight - 24;
    const barSplit = (pageWidth - marginX * 2) * 0.72;
    doc.setFillColor(...primaryRgb);
    doc.rect(marginX, barY, barSplit, 4, 'F');
    doc.setFillColor(...secondaryRgb);
    doc.rect(marginX + barSplit, barY, pageWidth - marginX * 2 - barSplit, 4, 'F');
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
      doc.internal.pageSize.getHeight() - 32,
    );
  }

  const fileParts = ['bills', slugify(className), slugify(termName)].filter(Boolean);
  doc.save(`${fileParts.join('-')}.pdf`);
}
