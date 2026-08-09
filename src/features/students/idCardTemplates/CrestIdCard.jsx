import { getOnColor, isValidHexColor } from '../../../lib/colorContrast';
import { DEFAULT_BRAND_COLOR, DEFAULT_BRAND_COLOR_SECONDARY, classLabel } from './shared';

// "Crest" template — an angled header band, a bordered photo overlapping
// its diagonal edge, a rotated year label along the left margin, and a
// pill-shaped "Student" ribbon. Modeled on a staff/teacher badge design
// (shield crest, angled banner) rather than the other templates' plain
// rectangular bands.
export function CrestIdCard({
  student, className, schoolName, schoolLogoUrl, academicYearName, qrDataUrl, brandColor, brandColorSecondary,
}) {
  if (!student) return null;

  const primary = isValidHexColor(brandColor) ? brandColor : DEFAULT_BRAND_COLOR;
  const secondary = isValidHexColor(brandColorSecondary) ? brandColorSecondary : DEFAULT_BRAND_COLOR_SECONDARY;
  const onPrimary = getOnColor(primary);
  const onSecondary = getOnColor(secondary);
  const style = {
    '--id-card-crest-primary': primary,
    '--id-card-crest-on-primary': onPrimary,
    '--id-card-crest-secondary': secondary,
    '--id-card-crest-on-secondary': onSecondary,
  };

  return (
    <div className="id-card id-card-crest" style={style}>
      <div className="id-card-crest-header">
        <span className="id-card-crest-logo-chip">
          {schoolLogoUrl ? <img src={schoolLogoUrl} alt="" /> : (schoolName || 'S').charAt(0)}
        </span>
        <div className="id-card-crest-header-text">
          <p className="id-card-crest-school-name">{schoolName || 'School'}</p>
          <p className="id-card-crest-doc-title">Student ID Card</p>
        </div>
      </div>

      <div className="id-card-crest-body">
        {academicYearName && <span className="id-card-crest-year">{academicYearName}</span>}

        <div className="id-card-crest-photo">
          {student.photoUrl ? <img src={student.photoUrl} alt="" /> : <span>{student.fullName.charAt(0)}</span>}
        </div>

        <p className="id-card-crest-name">{student.fullName}</p>
        <p className="id-card-crest-role">Student</p>

        <dl className="id-card-crest-details">
          <dt>Student ID</dt>
          <dd>{student.studentNumber}</dd>
          <dt>Class</dt>
          <dd>{classLabel(student.currentClassAssignment) || className || '—'}</dd>
        </dl>
      </div>

      <div className="id-card-crest-footer">
        {qrDataUrl && <img src={qrDataUrl} alt="" className="id-card-crest-qr" />}
        <span className="id-card-crest-footer-text">Scan to verify</span>
      </div>
    </div>
  );
}
