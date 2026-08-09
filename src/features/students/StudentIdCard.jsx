import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { IdCardDocument } from './IdCardDocument';
import { buildIdCardQrDataUrl } from './idCardPdf';
import { fetchAcademicYears } from '../academic/api';
import { useAuth } from '../../store/AuthContext';

function classLabel(assignment) {
  if (!assignment?.Class) return '—';
  return assignment.Class.Level ? `${assignment.Class.name} (${assignment.Class.Level.name})` : assignment.Class.name;
}

// Renders one student's actual ID card — shared by StudentIdCardModal (a
// popup preview) and StudentProfilePage (embedded directly on the page) so
// the QR/template wiring lives in exactly one place instead of twice.
export function StudentIdCard({ student }) {
  const { user } = useAuth();

  const { data: academicYears = [] } = useQuery({ queryKey: ['academic-years'], queryFn: fetchAcademicYears });
  const academicYearName = academicYears.find((y) => y.isCurrent)?.name;

  const [qrDataUrl, setQrDataUrl] = useState(null);

  useEffect(() => {
    if (!student) return undefined;
    let cancelled = false;
    buildIdCardQrDataUrl(student, user?.schoolId).then((url) => {
      if (!cancelled) setQrDataUrl(url);
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [student?.id, user?.schoolId]);

  if (!student) return null;

  return (
    <IdCardDocument
      student={student}
      className={classLabel(student.currentClassAssignment)}
      schoolName={user?.schoolName}
      schoolLogoUrl={user?.schoolLogoUrl}
      academicYearName={academicYearName}
      qrDataUrl={qrDataUrl}
      brandColor={user?.schoolBrandColor}
      brandColorSecondary={user?.schoolBrandColorSecondary}
      template={user?.schoolIdCardTemplate}
    />
  );
}
