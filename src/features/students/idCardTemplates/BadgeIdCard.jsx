import { isValidHexColor } from '../../../lib/colorContrast';
import { DEFAULT_BRAND_COLOR, DEFAULT_BRAND_COLOR_SECONDARY, classLabel } from './shared';

// "Badge" template — logo + school name on plain white, a circular photo
// ringed in the school's secondary color, then a two-tone stripe (primary
// over secondary) along the bottom with the QR code overlapping it. Modeled
// on a badge-style visitor/student ID rather than the Classic template's
// single-color header band.
export function BadgeIdCard({
  student, className, schoolName, schoolLogoUrl, qrDataUrl, brandColor, brandColorSecondary,
}) {
  if (!student) return null;

  const primary = isValidHexColor(brandColor) ? brandColor : DEFAULT_BRAND_COLOR;
  const secondary = isValidHexColor(brandColorSecondary) ? brandColorSecondary : DEFAULT_BRAND_COLOR_SECONDARY;
  const style = { '--id-card-badge-primary': primary, '--id-card-badge-secondary': secondary };

  return (
    <div className="id-card id-card-badge" style={style}>
      <div className="id-card-badge-body">
        <div className="id-card-badge-header">
          {schoolLogoUrl ? (
            <img src={schoolLogoUrl} alt="" className="id-card-badge-logo" />
          ) : (
            <span className="id-card-badge-logo id-card-badge-logo-fallback">{(schoolName || 'S').charAt(0)}</span>
          )}
          <p className="id-card-badge-school-name">{schoolName || 'School'}</p>
        </div>

        <div className="id-card-badge-photo-ring">
          {student.photoUrl ? <img src={student.photoUrl} alt="" /> : <span>{student.fullName.charAt(0)}</span>}
        </div>

        <p className="id-card-badge-name">{student.fullName}</p>
        <p className="id-card-badge-role">Student</p>

        <dl className="id-card-badge-details">
          <dt>ID Number</dt>
          <dd>{student.studentNumber}</dd>
          <dt>Class</dt>
          <dd>{classLabel(student.currentClassAssignment) || className || '—'}</dd>
        </dl>
      </div>

      <div className="id-card-badge-stripes">
        {qrDataUrl && (
          <div className="id-card-badge-qr">
            <img src={qrDataUrl} alt="" />
          </div>
        )}
      </div>
    </div>
  );
}
