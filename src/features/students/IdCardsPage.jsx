import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchStudents } from './api';
import { fetchClasses, fetchAcademicYears } from '../academic/api';
import { IdCardDocument } from './IdCardDocument';
import { generateIdCardsPdf, loadImageAsDataUrl, buildIdCardQrDataUrl } from './idCardPdf';
import { printReport, useClearPrintClassAfterPrint } from '../accounting/usePrintDocument';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PageCard } from '../../components/PageCard';
import { ChevronIcon, IdCardIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];
const EMPTY_MAP = new Map();

export function IdCardsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { user } = useAuth();
  const toast = useToast();
  useClearPrintClassAfterPrint();

  const [searchParams] = useSearchParams();
  const presetStudentId = searchParams.get('studentId') || 'all';
  const presetClassId = searchParams.get('classId') || 'all';

  const [classId, setClassId] = useState(presetClassId);
  const [studentId, setStudentId] = useState(presetStudentId);
  const [search, setSearch] = useState('');
  const [exporting, setExporting] = useState(false);
  const [qrDataUrls, setQrDataUrls] = useState(EMPTY_MAP);

  const { data: students = EMPTY_ARRAY, isLoading } = useQuery({ queryKey: ['students'], queryFn: () => fetchStudents() });
  const { data: classes = EMPTY_ARRAY } = useQuery({ queryKey: ['classes'], queryFn: () => fetchClasses() });
  const { data: academicYears = EMPTY_ARRAY } = useQuery({ queryKey: ['academic-years'], queryFn: fetchAcademicYears });

  const academicYearName = academicYears.find((y) => y.isCurrent)?.name;

  // ID cards only make sense for students currently on roll — a
  // TRANSFERRED/WITHDRAWN/GRADUATED student has no reason to walk through
  // the gate with one.
  const activeStudents = useMemo(() => students.filter((s) => s.status === 'ACTIVE'), [students]);

  const classFiltered = useMemo(() => {
    if (classId === 'all') return activeStudents;
    return activeStudents.filter((s) => s.currentClassAssignment?.classId === classId);
  }, [activeStudents, classId]);

  useEffect(() => {
    if (studentId !== 'all' && !classFiltered.some((s) => s.id === studentId)) setStudentId('all');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classFiltered]);

  const searched = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return classFiltered;
    return classFiltered.filter((s) => s.fullName.toLowerCase().includes(query) || s.studentNumber.toLowerCase().includes(query));
  }, [classFiltered, search]);

  const visibleStudents = studentId === 'all' ? searched : searched.filter((s) => s.id === studentId);

  // QR codes are generated for whatever's currently on screen — cheap,
  // client-side (qrcode's canvas encoder), so there's no need to persist
  // them; the card is always re-derivable from the student record itself.
  useEffect(() => {
    let cancelled = false;
    async function run() {
      const entries = await Promise.all(
        visibleStudents.map(async (s) => [s.id, await buildIdCardQrDataUrl(s, user?.schoolId)]),
      );
      if (!cancelled) setQrDataUrls(new Map(entries));
    }
    if (visibleStudents.length > 0) run();
    else setQrDataUrls(EMPTY_MAP);
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleStudents.map((s) => s.id).join(','), user?.schoolId]);

  const selectedClassName = classes.find((c) => c.id === classId)?.name;

  const handleDownload = async () => {
    if (visibleStudents.length === 0) return;
    setExporting(true);
    try {
      const logoDataUrl = await loadImageAsDataUrl(user?.schoolLogoUrl);
      const photoDataUrls = new Map();
      for (const s of visibleStudents) {
        // eslint-disable-next-line no-await-in-loop
        photoDataUrls.set(s.id, await loadImageAsDataUrl(s.photoUrl));
      }
      generateIdCardsPdf({
        students: visibleStudents,
        schoolName: user?.schoolName,
        logoDataUrl,
        academicYearName,
        qrDataUrls,
        photoDataUrls,
        className: selectedClassName,
        brandColor: user?.schoolBrandColor,
        brandColorSecondary: user?.schoolBrandColorSecondary,
        template: user?.schoolIdCardTemplate,
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate PDF.'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><IdCardIcon /></span>
        <div className="page-header-text">
          <h2>Student ID Cards</h2>
          <p className="page-subhead">
            Generate a printable ID card — with a scannable QR code — for a whole class or a single student. Print
            directly, or download a PDF sized for RFID card stock and hand it to your card printer.
          </p>
        </div>
        <button
          type="button"
          className="page-header-toggle"
          onClick={() => setHeaderExpanded((v) => !v)}
          aria-expanded={headerExpanded}
          aria-label={headerExpanded ? 'Collapse header' : 'Expand header'}
        >
          <ChevronIcon open={headerExpanded} />
        </button>
      </div>

      <PageCard>
        <PageCard.Header>
          <div className="fee-amount-scope-row">
            <div className="form-field">
              <label htmlFor="id-card-class">Class</label>
              <select
                id="id-card-class"
                className="class-level-select"
                value={classId}
                onChange={(e) => { setClassId(e.target.value); setStudentId('all'); }}
              >
                <option value="all">All classes</option>
                {classes.map((k) => (
                  <option key={k.id} value={k.id}>{k.name}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="id-card-student">Student</label>
              <select id="id-card-student" value={studentId} onChange={(e) => setStudentId(e.target.value)}>
                <option value="all">{classId === 'all' ? 'All students' : 'All students in class'}</option>
                {classFiltered.map((s) => (
                  <option key={s.id} value={s.id}>{s.fullName} ({s.studentNumber})</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="id-card-search">Search</label>
              <input
                id="id-card-search"
                className="filter-search"
                placeholder="Search by name or student #"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
          <div className="row-actions">
            <button type="button" onClick={printReport} disabled={visibleStudents.length === 0}>Print</button>
            <button type="button" onClick={handleDownload} disabled={exporting || visibleStudents.length === 0}>
              {exporting ? 'Generating…' : 'Download PDF'}
            </button>
          </div>
        </PageCard.Header>

        <PageCard.Body>
          {isLoading ? (
            <p>Loading…</p>
          ) : visibleStudents.length === 0 ? (
            <p className="cell-muted">No active students match this selection.</p>
          ) : (
            <div className="id-card-grid id-card-print-area">
              {visibleStudents.map((student) => (
                <IdCardDocument
                  key={student.id}
                  student={student}
                  className={selectedClassName}
                  schoolName={user?.schoolName}
                  schoolLogoUrl={user?.schoolLogoUrl}
                  academicYearName={academicYearName}
                  qrDataUrl={qrDataUrls.get(student.id)}
                  brandColor={user?.schoolBrandColor}
                  brandColorSecondary={user?.schoolBrandColorSecondary}
                  template={user?.schoolIdCardTemplate}
                />
              ))}
            </div>
          )}
        </PageCard.Body>
      </PageCard>
    </div>
  );
}
