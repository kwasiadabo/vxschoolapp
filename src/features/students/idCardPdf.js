import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import { loadImageAsDataUrl } from '../reportCards/reportCardPdf';
import {
  getOnColor, hexToRgbArray, isValidHexColor, shadeColor,
} from '../../lib/colorContrast';
import { DEFAULT_BRAND_COLOR, DEFAULT_BRAND_COLOR_SECONDARY, classLabel } from './idCardTemplates/shared';

export { loadImageAsDataUrl };

// Encodes just enough to identify the student to a future verification
// scanner (studentId/studentNumber/schoolId) — no PII beyond what's already
// printed on the card face itself.
export async function buildIdCardQrDataUrl(student, schoolId) {
  const payload = JSON.stringify({
    type: 'VX_STUDENT_ID', studentId: student.id, studentNumber: student.studentNumber, schoolId,
  });
  return QRCode.toDataURL(payload, { margin: 1, width: 240, color: { dark: '#0f172a', light: '#ffffff' } });
}

function slugify(value) {
  return String(value || '').trim().replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '');
}

// Small self-contained helper mirroring reportCardPdf.js's own copy — kept
// local per this codebase's established convention of duplicating these
// tiny jsPDF primitives per file rather than sharing a util.
function imageFormatFromDataUrl(dataUrl) {
  const match = /^data:image\/(png|jpe?g|webp)/i.exec(dataUrl || '');
  if (!match) return null;
  const ext = match[1].toLowerCase();
  if (ext === 'jpg' || ext === 'jpeg') return 'JPEG';
  return ext.toUpperCase();
}

// Draws `imageDataUrl` clipped to a circle of the given center/radius —
// jsPDF's save/circle-path/clip/restore pattern (verified against this
// project's jsPDF version: circle+clip leaves content outside the circle
// path untouched once restoreGraphicsState() runs). Used for the Badge
// template's photo ring and the Banner template's logo chip.
function drawCircularImage(doc, imageDataUrl, format, cx, cy, r) {
  if (!format) return;
  try {
    doc.saveGraphicsState();
    doc.circle(cx, cy, r, null);
    doc.clip();
    doc.discardPath();
    doc.addImage(imageDataUrl, format, cx - r, cy - r, r * 2, r * 2);
  } catch {
    // Malformed/unsupported image — skip it rather than break the export.
  } finally {
    doc.restoreGraphicsState();
  }
}

// jsPDF has no native gradient-fill primitive, so this approximates the
// on-screen card's CSS color-mix() gradient by painting N thin vertical
// strips interpolated between a lightened and darkened shade of `hex` — the
// same two shade percentages the CSS uses, so screen and PDF match.
function drawGradientRect(doc, x, y, w, h, hex) {
  const from = hexToRgbArray(shadeColor(hex, 15));
  const to = hexToRgbArray(shadeColor(hex, -18));
  const steps = Math.max(8, Math.round(w));
  const stepW = w / steps;
  for (let i = 0; i < steps; i += 1) {
    const t = i / (steps - 1);
    doc.setFillColor(
      Math.round(from[0] + (to[0] - from[0]) * t),
      Math.round(from[1] + (to[1] - from[1]) * t),
      Math.round(from[2] + (to[2] - from[2]) * t),
    );
    // Overlap by half a point so anti-aliasing doesn't leave hairline gaps
    // between adjacent strips.
    doc.rect(x + i * stepW, y, stepW + 0.5, h, 'F');
  }
}

// Card is drawn at true CR80 size (53.98mm x 85.60mm ≈ 153pt x 243pt).
const CARD_W = 153;
const CARD_H = 243;
const HEADER_H = 34;
const COLS = 2;
const ROWS = 3;
const MARGIN_X = 30;
const MARGIN_Y = 30;
const GAP_X = 20;
const GAP_Y = 16;

function drawClassicCard(doc, x, y, {
  student, className, schoolName, logoDataUrl, academicYearName, qrDataUrl, photoDataUrl, accentRgb, brandColor,
}) {
  // The header band's fill is the school's own chosen brand color, with a
  // WCAG-derived on-color for its text/logo-chip contrast — same source of
  // truth (colorContrast.js) as the on-screen card, so the download matches
  // what was just previewed.
  const effectiveBrandHex = isValidHexColor(brandColor) ? brandColor : DEFAULT_BRAND_COLOR;
  const onBrandRgb = hexToRgbArray(getOnColor(effectiveBrandHex));

  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(1);
  doc.roundedRect(x, y, CARD_W, CARD_H, 6, 6);

  drawGradientRect(doc, x, y, CARD_W, HEADER_H, effectiveBrandHex);

  const padX = x + 10;
  const logoSize = 18;
  const headerMidY = y + HEADER_H / 2;
  const logoFormat = logoDataUrl ? imageFormatFromDataUrl(logoDataUrl) : null;
  const textX = logoFormat ? padX + logoSize + 6 : padX;

  if (logoFormat) {
    // White chip behind the logo, independent of the header's own color —
    // same reasoning as the on-screen card's .id-card-logo-chip.
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(padX, headerMidY - logoSize / 2, logoSize, logoSize, 2, 2, 'F');
    try {
      doc.addImage(logoDataUrl, logoFormat, padX + 2, headerMidY - logoSize / 2 + 2, logoSize - 4, logoSize - 4);
    } catch {
      // Malformed/unsupported image — skip it rather than break the export.
    }
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...onBrandRgb);
  doc.text(doc.splitTextToSize(schoolName || 'School', CARD_W - (textX - x) - 10), textX, headerMidY - 2);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6);
  doc.text('STUDENT ID CARD', textX, headerMidY + 8);

  let cursorY = y + HEADER_H + 20;
  const photoW = 64;
  const photoH = 74;
  const photoX = x + (CARD_W - photoW) / 2;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.75);
  doc.roundedRect(photoX, cursorY, photoW, photoH, 3, 3);
  const photoFormat = photoDataUrl ? imageFormatFromDataUrl(photoDataUrl) : null;
  if (photoFormat) {
    try {
      doc.addImage(photoDataUrl, photoFormat, photoX, cursorY, photoW, photoH);
    } catch {
      // Same fallback as the logo.
    }
  }

  cursorY += photoH + 12;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(student.fullName, x + CARD_W / 2, cursorY, { align: 'center', maxWidth: CARD_W - 16 });

  cursorY += 10;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text(classLabel(student.currentClassAssignment) || className || '—', x + CARD_W / 2, cursorY, { align: 'center' });

  cursorY += 11;
  doc.setFontSize(6.5);
  const details = [
    ['Student ID', student.studentNumber || '—'],
    ['Date of birth', student.dateOfBirth || '—'],
    ['Gender', student.gender === 'MALE' ? 'Male' : 'Female'],
  ];
  details.forEach(([label, value]) => {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 116, 139);
    doc.text(label, padX, cursorY);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(value, x + CARD_W - 10, cursorY, { align: 'right' });
    cursorY += 8;
  });

  const footerY = y + CARD_H - 40;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.5);
  doc.line(x + 8, footerY, x + CARD_W - 8, footerY);

  const qrFormat = qrDataUrl ? imageFormatFromDataUrl(qrDataUrl) : null;
  if (qrFormat) {
    try {
      doc.addImage(qrDataUrl, qrFormat, padX, footerY + 6, 30, 30);
    } catch {
      // Same fallback as the logo/photo.
    }
  }
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5);
  doc.setTextColor(148, 163, 184);
  doc.text('SCAN TO VERIFY', padX + 15, footerY + 40, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6);
  doc.setTextColor(...accentRgb);
  doc.text('RFID ENABLED', x + CARD_W - 10, footerY + 16, { align: 'right' });
  if (academicYearName) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.5);
    doc.setTextColor(148, 163, 184);
    doc.text(academicYearName, x + CARD_W - 10, footerY + 25, { align: 'right' });
  }
}

// "Badge" template — logo + school name on plain white, a ring-bordered
// circular photo, then a two-tone stripe (primary over secondary) along the
// bottom with the QR overlapping it. Mirrors BadgeIdCard.jsx.
function drawBadgeCard(doc, x, y, {
  student, className, schoolName, logoDataUrl, qrDataUrl, photoDataUrl, brandColor, brandColorSecondary,
}) {
  const primaryHex = isValidHexColor(brandColor) ? brandColor : DEFAULT_BRAND_COLOR;
  const secondaryHex = isValidHexColor(brandColorSecondary) ? brandColorSecondary : DEFAULT_BRAND_COLOR_SECONDARY;
  const primaryRgb = hexToRgbArray(primaryHex);
  const secondaryRgb = hexToRgbArray(secondaryHex);

  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(1);
  doc.roundedRect(x, y, CARD_W, CARD_H, 6, 6);

  const padX = x + 10;
  const logoSize = 18;
  const logoFormat = logoDataUrl ? imageFormatFromDataUrl(logoDataUrl) : null;
  const textX = padX + logoSize + 6;
  if (logoFormat) {
    try {
      doc.addImage(logoDataUrl, logoFormat, padX, y + 12, logoSize, logoSize);
    } catch {
      // Malformed/unsupported image — skip it rather than break the export.
    }
  } else {
    doc.setFillColor(...primaryRgb);
    doc.roundedRect(padX, y + 12, logoSize, logoSize, 3, 3, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(255, 255, 255);
    doc.text((schoolName || 'S').charAt(0).toUpperCase(), padX + logoSize / 2, y + 12 + logoSize / 2 + 3, { align: 'center' });
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text(doc.splitTextToSize(schoolName || 'School', CARD_W - (textX - x) - 10), textX, y + 22);

  const ringR = 32;
  const ringCx = x + CARD_W / 2;
  const ringCy = y + 76;
  doc.setDrawColor(...secondaryRgb);
  doc.setLineWidth(2.5);
  doc.circle(ringCx, ringCy, ringR, 'S');
  drawCircularImage(doc, photoDataUrl, photoDataUrl ? imageFormatFromDataUrl(photoDataUrl) : null, ringCx, ringCy, ringR - 2);

  let cursorY = ringCy + ringR + 16;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(student.fullName, x + CARD_W / 2, cursorY, { align: 'center', maxWidth: CARD_W - 16 });

  cursorY += 11;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(...secondaryRgb);
  doc.text('STUDENT', x + CARD_W / 2, cursorY, { align: 'center' });

  cursorY += 18;
  doc.setFontSize(6.5);
  [
    ['ID Number', student.studentNumber || '—'],
    ['Class', classLabel(student.currentClassAssignment) || className || '—'],
  ].forEach(([label, value]) => {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 116, 139);
    doc.text(label.toUpperCase(), padX, cursorY);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(value, x + CARD_W - 10, cursorY, { align: 'right' });
    cursorY += 10;
  });

  const stripeH = 22;
  const stripeY = y + CARD_H - stripeH;
  drawGradientRect(doc, x, stripeY, CARD_W, stripeH / 2, primaryHex);
  drawGradientRect(doc, x, stripeY + stripeH / 2, CARD_W, stripeH / 2, secondaryHex);

  const qrFormat = qrDataUrl ? imageFormatFromDataUrl(qrDataUrl) : null;
  if (qrFormat) {
    const qrSize = 32;
    const qrX = x + CARD_W - 10 - qrSize;
    const qrY = y + CARD_H - stripeH - qrSize + 6;
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(qrX - 2, qrY - 2, qrSize + 4, qrSize + 4, 2, 2, 'F');
    try {
      doc.addImage(qrDataUrl, qrFormat, qrX, qrY, qrSize, qrSize);
    } catch {
      // Malformed/unsupported image — skip it rather than break the export.
    }
  }
}

// "Banner" template — a colored header (circular logo chip + school name)
// above a white body with the photo and QR side by side, and a colored
// footer carrying the "Student" label. Mirrors BannerIdCard.jsx.
function drawBannerCard(doc, x, y, {
  student, className, schoolName, logoDataUrl, qrDataUrl, photoDataUrl, brandColor, brandColorSecondary,
}) {
  const primaryHex = isValidHexColor(brandColor) ? brandColor : DEFAULT_BRAND_COLOR;
  const secondaryHex = isValidHexColor(brandColorSecondary) ? brandColorSecondary : DEFAULT_BRAND_COLOR_SECONDARY;
  const primaryRgb = hexToRgbArray(primaryHex);
  const onPrimaryRgb = hexToRgbArray(getOnColor(primaryHex));
  const onSecondaryRgb = hexToRgbArray(getOnColor(secondaryHex));

  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(1);
  doc.roundedRect(x, y, CARD_W, CARD_H, 6, 6);

  const headerH = 40;
  drawGradientRect(doc, x, y, CARD_W, headerH, primaryHex);

  const chipR = 13;
  const chipCx = x + 10 + chipR;
  const chipCy = y + headerH / 2;
  doc.setFillColor(255, 255, 255);
  doc.circle(chipCx, chipCy, chipR, 'F');
  const logoFormat = logoDataUrl ? imageFormatFromDataUrl(logoDataUrl) : null;
  if (logoFormat) {
    drawCircularImage(doc, logoDataUrl, logoFormat, chipCx, chipCy, chipR - 2);
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...primaryRgb);
    doc.text((schoolName || 'S').charAt(0).toUpperCase(), chipCx, chipCy + 3.5, { align: 'center' });
  }

  const textX = chipCx + chipR + 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...onPrimaryRgb);
  doc.text(doc.splitTextToSize((schoolName || 'School').toUpperCase(), x + CARD_W - textX - 8), textX, chipCy + 2);

  const boxSize = 54;
  // cursorY tracks the bottom edge of the photo/QR row — must clear the
  // header band (headerH) plus a margin before the box's own height is
  // subtracted back off it, or the box's top would land inside the header.
  let cursorY = y + headerH + 16 + boxSize;
  const gap = 8;
  const totalW = boxSize * 2 + gap;
  const startX = x + (CARD_W - totalW) / 2;

  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.75);
  doc.roundedRect(startX, cursorY - boxSize, boxSize, boxSize, 4, 4);
  const photoFormat = photoDataUrl ? imageFormatFromDataUrl(photoDataUrl) : null;
  if (photoFormat) {
    try {
      doc.addImage(photoDataUrl, photoFormat, startX, cursorY - boxSize, boxSize, boxSize);
    } catch {
      // Malformed/unsupported image — skip it rather than break the export.
    }
  }

  const qrX = startX + boxSize + gap;
  doc.roundedRect(qrX, cursorY - boxSize, boxSize, boxSize, 4, 4);
  const qrFormat = qrDataUrl ? imageFormatFromDataUrl(qrDataUrl) : null;
  if (qrFormat) {
    try {
      doc.addImage(qrDataUrl, qrFormat, qrX + 4, cursorY - boxSize + 4, boxSize - 8, boxSize - 8);
    } catch {
      // Malformed/unsupported image — skip it rather than break the export.
    }
  }

  cursorY += 16;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(student.fullName, x + CARD_W / 2, cursorY, { align: 'center', maxWidth: CARD_W - 16 });

  cursorY += 11;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `${student.studentNumber || '—'}  ·  ${classLabel(student.currentClassAssignment) || className || '—'}`,
    x + CARD_W / 2,
    cursorY,
    { align: 'center' },
  );

  const footerH = 24;
  const footerY = y + CARD_H - footerH;
  drawGradientRect(doc, x, footerY, CARD_W, footerH, secondaryHex);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...onSecondaryRgb);
  doc.text('STUDENT', x + CARD_W / 2, footerY + footerH / 2 + 2.5, { align: 'center' });
}

// "Crest" template — an angled header (a gradient rect with a triangular
// notch cut into its bottom-right, approximating CrestIdCard.jsx's
// clip-path diagonal), a bordered photo overlapping that diagonal edge, a
// rotated year label along the left margin, and a pill-shaped "Student"
// ribbon.
function drawCrestCard(doc, x, y, {
  student, className, schoolName, logoDataUrl, academicYearName, qrDataUrl, photoDataUrl, brandColor, brandColorSecondary,
}) {
  const primaryHex = isValidHexColor(brandColor) ? brandColor : DEFAULT_BRAND_COLOR;
  const secondaryHex = isValidHexColor(brandColorSecondary) ? brandColorSecondary : DEFAULT_BRAND_COLOR_SECONDARY;
  const secondaryRgb = hexToRgbArray(secondaryHex);
  const onPrimaryRgb = hexToRgbArray(getOnColor(primaryHex));
  const onSecondaryRgb = hexToRgbArray(getOnColor(secondaryHex));

  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(1);
  doc.roundedRect(x, y, CARD_W, CARD_H, 6, 6);

  // Header is drawn at its tallest (left-edge) height, then a white
  // triangle carves away the bottom-right corner down to the shorter
  // right-edge height — the same shape CrestIdCard.jsx's
  // clip-path: polygon(0 0, 100% 0, 100% 62%, 0 100%) produces.
  const headerH = 54;
  const headerHRight = headerH * 0.62;
  drawGradientRect(doc, x, y, CARD_W, headerH, primaryHex);
  doc.setFillColor(255, 255, 255);
  doc.triangle(x, y + headerH, x + CARD_W, y + headerH, x + CARD_W, y + headerHRight, 'F');

  const chipR = 11;
  const chipCx = x + 10 + chipR;
  const chipCy = y + 18;
  doc.setFillColor(255, 255, 255);
  doc.circle(chipCx, chipCy, chipR, 'F');
  const logoFormat = logoDataUrl ? imageFormatFromDataUrl(logoDataUrl) : null;
  if (logoFormat) {
    drawCircularImage(doc, logoDataUrl, logoFormat, chipCx, chipCy, chipR - 2);
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...hexToRgbArray(primaryHex));
    doc.text((schoolName || 'S').charAt(0).toUpperCase(), chipCx, chipCy + 3, { align: 'center' });
  }

  const textX = chipCx + chipR + 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...onPrimaryRgb);
  const nameLines = doc.splitTextToSize(schoolName || 'School', CARD_W - (textX - x) - 10);
  doc.text(nameLines, textX, y + 15);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.5);
  // Pushed down an extra line's worth when the school name wraps, or it
  // would overlap the second line instead of sitting cleanly below it.
  doc.text('STUDENT ID CARD', textX, y + 25 + (nameLines.length - 1) * 9);

  if (academicYearName) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.5);
    doc.setTextColor(100, 116, 139);
    doc.text(academicYearName, x + 11, y + headerH + 66, { angle: 90 });
  }

  const photoSize = 56;
  const photoX = x + (CARD_W - photoSize) / 2;
  const photoY = y + headerH - 22;
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(photoX - 3, photoY - 3, photoSize + 6, photoSize + 6, 6, 6, 'F');
  const photoFormat = photoDataUrl ? imageFormatFromDataUrl(photoDataUrl) : null;
  if (photoFormat) {
    try {
      doc.addImage(photoDataUrl, photoFormat, photoX, photoY, photoSize, photoSize);
    } catch {
      // Malformed/unsupported image — skip it rather than break the export.
    }
  }
  doc.setDrawColor(...secondaryRgb);
  doc.setLineWidth(2.5);
  doc.roundedRect(photoX, photoY, photoSize, photoSize, 4, 4, 'S');

  let cursorY = photoY + photoSize + 18;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(student.fullName, x + CARD_W / 2, cursorY, { align: 'center', maxWidth: CARD_W - 16 });

  cursorY += 14;
  const ribbonText = 'STUDENT';
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  const ribbonW = doc.getTextWidth(ribbonText) + 18;
  const ribbonH = 13;
  doc.setFillColor(...secondaryRgb);
  doc.roundedRect(x + CARD_W / 2 - ribbonW / 2, cursorY - ribbonH + 3, ribbonW, ribbonH, ribbonH / 2, ribbonH / 2, 'F');
  doc.setTextColor(...onSecondaryRgb);
  doc.text(ribbonText, x + CARD_W / 2, cursorY, { align: 'center' });

  cursorY += 22;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.5);
  doc.line(x + 10, cursorY - 9, x + CARD_W - 10, cursorY - 9);
  doc.setFontSize(6.5);
  [
    ['Student ID', student.studentNumber || '—'],
    ['Class', classLabel(student.currentClassAssignment) || className || '—'],
  ].forEach(([label, value]) => {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 116, 139);
    doc.text(label.toUpperCase(), x + 10, cursorY);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(value, x + CARD_W - 10, cursorY, { align: 'right' });
    cursorY += 10;
  });

  const footerY = y + CARD_H - 22;
  doc.setDrawColor(...secondaryRgb);
  doc.setLineWidth(1.5);
  doc.line(x, footerY, x + CARD_W, footerY);

  const qrFormat = qrDataUrl ? imageFormatFromDataUrl(qrDataUrl) : null;
  const qrSize = 16;
  const labelText = 'SCAN TO VERIFY';
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.5);
  const labelW = doc.getTextWidth(labelText);
  const groupW = (qrFormat ? qrSize + 4 : 0) + labelW;
  const groupX = x + CARD_W / 2 - groupW / 2;
  if (qrFormat) {
    try {
      doc.addImage(qrDataUrl, qrFormat, groupX, footerY + 5, qrSize, qrSize);
    } catch {
      // Malformed/unsupported image — skip it rather than break the export.
    }
  }
  doc.setTextColor(100, 116, 139);
  doc.text(labelText, groupX + (qrFormat ? qrSize + 4 : 0), footerY + 15);
}

const TEMPLATE_DRAWERS = {
  classic: drawClassicCard,
  badge: drawBadgeCard,
  banner: drawBannerCard,
  crest: drawCrestCard,
};

// students: array of student records (already carrying currentClassAssignment).
// qrDataUrls/photoDataUrls: Maps keyed by student.id, pre-loaded by the
// caller (IdCardsPage) the same way ReportCardPage pre-loads photos before
// calling generateReportCardsPdf.
export function generateIdCardsPdf({
  students, schoolName, logoDataUrl, academicYearName, qrDataUrls, photoDataUrls, className,
  brandColor, brandColorSecondary, template,
}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const accentRgb = [37, 99, 235];
  const perPage = COLS * ROWS;
  const drawCard = TEMPLATE_DRAWERS[template] || drawClassicCard;

  students.forEach((student, index) => {
    const posOnPage = index % perPage;
    if (index > 0 && posOnPage === 0) doc.addPage();
    const col = posOnPage % COLS;
    const row = Math.floor(posOnPage / COLS);
    const x = MARGIN_X + col * (CARD_W + GAP_X);
    const y = MARGIN_Y + row * (CARD_H + GAP_Y);

    drawCard(doc, x, y, {
      student,
      className,
      schoolName,
      logoDataUrl,
      academicYearName,
      qrDataUrl: qrDataUrls ? qrDataUrls.get(student.id) : null,
      photoDataUrl: photoDataUrls ? photoDataUrls.get(student.id) : null,
      accentRgb,
      brandColor,
      brandColorSecondary,
    });
  });

  const fileParts = students.length === 1
    ? ['id-card', slugify(students[0].fullName)]
    : ['id-cards', slugify(className)];
  doc.save(`${fileParts.filter(Boolean).join('-')}.pdf`);
}
