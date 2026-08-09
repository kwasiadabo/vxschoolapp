import { formatDateOrDash } from '../../../lib/formatDate';
import { getOnColor, isValidHexColor } from '../../../lib/colorContrast';
import { DEFAULT_BRAND_COLOR, classLabel } from './shared';

// RFID glyph — a plain signal-wave icon rather than a photo of an actual
// chip, since the card itself carries no embedded chip; the RFID/NFC
// hardware is added afterwards by whatever physical card printer the school
// uses. This just signals "this card is RFID-ready" to the person printing it.
function RfidGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3a9 9 0 0 1 9 9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M12 7a5 5 0 0 1 5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="12" cy="17" r="1.8" fill="currentColor" />
    </svg>
  );
}

// Single CR80-proportioned (53.98mm x 85.60mm) printable student ID card —
// the "Classic" template: a single-color header band, centered photo,
// stacked details, QR + RFID footer. Pure presentational — the QR data URL
// is generated once by the caller (IdCardsPage / idCardPdf.js share the
// same qrcode.toDataURL call) rather than each card re-encoding it on every
// render.
export function ClassicIdCard({
  student, className, schoolName, schoolLogoUrl, academicYearName, qrDataUrl, brandColor,
}) {
  if (!student) return null;

  const headerColor = isValidHexColor(brandColor) ? brandColor : DEFAULT_BRAND_COLOR;
  // Text/icon color for the header band is derived (WCAG contrast), not
  // guessed — a school can pick any hex, including light ones a fixed white
  // wouldn't read against.
  const onHeaderColor = getOnColor(headerColor);
  const headerStyle = { '--id-card-header-bg': headerColor, '--id-card-header-fg': onHeaderColor };

  return (
    <div className="id-card">
      <div className="id-card-header" style={headerStyle}>
        {schoolLogoUrl && (
          // White chip behind the logo — schools upload logos with
          // transparent backgrounds in all kinds of colors (including dark
          // marks meant for a light background), so the logo stays legible
          // regardless of which header color the school picked.
          <span className="id-card-logo-chip">
            <img src={schoolLogoUrl} alt="" className="id-card-logo" />
          </span>
        )}
        <div className="id-card-header-text">
          <p className="id-card-school-name">{schoolName || 'School'}</p>
          <p className="id-card-doc-title">Student ID Card</p>
        </div>
      </div>

      <div className="id-card-body">
        <div className="id-card-photo">
          {student.photoUrl ? <img src={student.photoUrl} alt="" /> : <span>{student.fullName.charAt(0)}</span>}
        </div>

        <p className="id-card-name">{student.fullName}</p>
        <p className="id-card-class">{classLabel(student.currentClassAssignment) || className}</p>

        <dl className="id-card-details">
          <dt>Student ID</dt>
          <dd>{student.studentNumber}</dd>
          <dt>Date of birth</dt>
          <dd>{formatDateOrDash(student.dateOfBirth)}</dd>
          <dt>Gender</dt>
          <dd>{student.gender === 'MALE' ? 'Male' : 'Female'}</dd>
        </dl>

        <div className="id-card-footer">
          {qrDataUrl && (
            <div className="id-card-qr">
              <img src={qrDataUrl} alt="" />
              <span>Scan to verify</span>
            </div>
          )}
          <div className="id-card-footer-meta">
            <span className="id-card-rfid-badge"><RfidGlyph /> RFID enabled</span>
            {academicYearName && <span className="id-card-year">{academicYearName}</span>}
          </div>
        </div>
      </div>
    </div>
  );
}
