import { getOnColor, isValidHexColor } from '../../../lib/colorContrast';
import { DEFAULT_BRAND_COLOR, DEFAULT_BRAND_COLOR_SECONDARY, classLabel } from './shared';

// "Banner" template — a colored header band (circular logo chip + school
// name) above a white body with the photo and QR code side by side, and a
// colored footer band carrying the "Student" label. The header and footer
// each derive their own on-color independently (WCAG contrast), since a
// school's primary and secondary colors can land anywhere on the lightness
// scale relative to each other.
export function BannerIdCard({
  student, className, schoolName, schoolLogoUrl, qrDataUrl, brandColor, brandColorSecondary,
}) {
  if (!student) return null;

  const primary = isValidHexColor(brandColor) ? brandColor : DEFAULT_BRAND_COLOR;
  const secondary = isValidHexColor(brandColorSecondary) ? brandColorSecondary : DEFAULT_BRAND_COLOR_SECONDARY;
  const onPrimary = getOnColor(primary);
  const onSecondary = getOnColor(secondary);
  const style = {
    '--id-card-banner-primary': primary,
    '--id-card-banner-on-primary': onPrimary,
    '--id-card-banner-secondary': secondary,
    '--id-card-banner-on-secondary': onSecondary,
  };

  return (
    <div className="id-card id-card-banner" style={style}>
      <div className="id-card-banner-header">
        <span className="id-card-banner-logo-chip">
          {schoolLogoUrl ? <img src={schoolLogoUrl} alt="" /> : (schoolName || 'S').charAt(0)}
        </span>
        <p className="id-card-banner-school-name">{schoolName || 'School'}</p>
      </div>

      <div className="id-card-banner-body">
        <div className="id-card-banner-photo">
          {student.photoUrl ? <img src={student.photoUrl} alt="" /> : <span>{student.fullName.charAt(0)}</span>}
        </div>
        {qrDataUrl && (
          <div className="id-card-banner-qr">
            <img src={qrDataUrl} alt="" />
          </div>
        )}
      </div>

      <p className="id-card-banner-name">{student.fullName}</p>
      <p className="id-card-banner-meta">
        {student.studentNumber} · {classLabel(student.currentClassAssignment) || className || '—'}
      </p>

      <div className="id-card-banner-footer">Student</div>
    </div>
  );
}
