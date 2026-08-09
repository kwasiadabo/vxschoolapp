import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import { formatDate, formatDateTime } from '../../lib/formatDate';
import { loadImageAsDataUrl } from '../reportCards/reportCardPdf';

export { loadImageAsDataUrl };

// Encodes just enough for VerifyApplicantPage to look the applicant back up
// — same narrow-payload convention as buildIdCardQrDataUrl (students/
// idCardPdf.js).
export async function buildOfferLetterQrDataUrl(applicantId) {
  const verifyUrl = `${window.location.origin}/verify/applicant/${applicantId}`;
  return QRCode.toDataURL(verifyUrl, { margin: 1, width: 200, color: { dark: '#0f172a', light: '#ffffff' } });
}

function imageFormatFromDataUrl(dataUrl) {
  const match = /^data:image\/(png|jpe?g|webp)/i.exec(dataUrl || '');
  if (!match) return null;
  const ext = match[1].toLowerCase();
  if (ext === 'jpg' || ext === 'jpeg') return 'JPEG';
  return ext.toUpperCase();
}

function drawLetterhead(doc, { schoolName, logoDataUrl }) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 48;
  const logoFormat = logoDataUrl ? imageFormatFromDataUrl(logoDataUrl) : null;

  let y = 40;
  if (logoFormat) {
    try {
      doc.addImage(logoDataUrl, logoFormat, marginX, y, 64, 64);
    } catch {
      // Malformed/unsupported image — skip it rather than break the export.
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text(schoolName || 'School', logoFormat ? marginX + 76 : marginX, y + 26);

  y += 84;
  doc.setDrawColor(226, 232, 240);
  doc.line(marginX, y, pageWidth - marginX, y);

  return y + 30;
}

function drawFooter(doc, qrDataUrl) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 48;

  if (qrDataUrl) {
    try {
      doc.addImage(qrDataUrl, 'PNG', pageWidth - marginX - 70, pageHeight - 140, 70, 70);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(120);
      doc.text('Scan to verify', pageWidth - marginX - 70, pageHeight - 62, { maxWidth: 70 });
    } catch {
      // Malformed/unsupported QR image — skip it rather than break the export.
    }
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(120);
  doc.text(`Generated ${formatDateTime(new Date())}`, marginX, pageHeight - 32);
}

// A single-page formal offer letter for an ACCEPTED applicant, with a QR
// code linking to VerifyApplicantPage — same "letter with verification
// stamp" idea as students/idCardPdf.js's ID cards, just for the admissions
// moment instead. schoolAddress/schoolPhone/schoolEmail/headteacherName are
// all optional; blank ones are simply omitted from the signature block.
export async function generateOfferLetterPdf({
  applicant, schoolName, schoolAddress, schoolPhone, schoolEmail, headteacherName, logoDataUrl,
}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const marginX = 48;
  const pageWidth = doc.internal.pageSize.getWidth();
  const contentWidth = pageWidth - marginX * 2;

  let y = drawLetterhead(doc, { schoolName, logoDataUrl });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(formatDate(new Date()), marginX, y);
  y += 30;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text('Offer of Admission', marginX, y);
  y += 24;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(30, 41, 59);
  const bodyLines = doc.splitTextToSize(
    `Dear Parent/Guardian,\n\n`
    + `We are pleased to inform you that ${applicant.fullName}'s application to ${schoolName || 'our school'}`
    + `${applicant.desiredClassLabel ? ` for ${applicant.desiredClassLabel}` : ''} has been successful.\n\n`
    + `Student reference: ${applicant.studentNumber}\n\n`
    + `Please contact the school office to complete enrollment, including class placement and payment of the `
    + `admission fee. We look forward to welcoming ${applicant.fullName} to our school community.`,
    contentWidth,
  );
  doc.text(bodyLines, marginX, y, { lineHeightFactor: 1.5 });
  y += bodyLines.length * 15 + 30;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.text('Yours sincerely,', marginX, y);
  y += 44;
  doc.setDrawColor(148, 163, 184);
  doc.line(marginX, y, marginX + 160, y);
  y += 14;
  doc.setFont('helvetica', 'bold');
  doc.text(headteacherName || 'Head Teacher', marginX, y);

  const contactLines = [schoolAddress, schoolPhone, schoolEmail].filter(Boolean);
  if (contactLines.length) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    let cy = y + 40;
    contactLines.forEach((line) => {
      doc.text(line, marginX, cy);
      cy += 12;
    });
  }

  const qrDataUrl = await buildOfferLetterQrDataUrl(applicant.id);
  drawFooter(doc, qrDataUrl);

  doc.save(`offer-letter-${applicant.studentNumber}.pdf`);
}
