import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchClassAssignments } from './api';
import { fetchAcademicYears, fetchClasses, fetchLevels } from '../academic/api';
import { ClassListReportDocument } from './ClassListReportDocument';
import { generateClassListReportPdf } from './classListReportPdf';
import { loadImageAsDataUrl } from '../financials/billPdf';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { ChevronIcon, ClassesIcon, RosterIcon } from '../../app/AppLayout';

// Printing reuses the shared "printing-document" print mechanism (see
// index.css's @media print block) — reveals .report-print-area rather than
// a modal.
function printReport() {
  document.body.classList.add('printing-document');
  window.print();
}

// Assignment rows carry Class -> Level nested, but no per-class sequence —
// only Level.sequenceOrder does (see academic/service.js#listClasses, which
// itself only orders classes by name within a level). Grouping follows that
// same convention: by level's sequence, then by class name within it.
function groupByClass(assignments) {
  const groups = new Map();
  assignments.forEach((a) => {
    const klass = a.Class;
    if (!klass) return;
    if (!groups.has(klass.id)) {
      groups.set(klass.id, {
        classId: klass.id,
        className: klass.name,
        levelName: klass.Level?.name || 'No level',
        levelSequence: klass.Level?.sequenceOrder ?? Number.MAX_SAFE_INTEGER,
        students: [],
      });
    }
    groups.get(klass.id).students.push(a.Student);
  });

  return [...groups.values()]
    .map((group) => ({
      ...group,
      students: group.students
        .slice()
        .sort((a, b) => (a.fullName || '').localeCompare(b.fullName || '')),
    }))
    .sort((a, b) => a.levelSequence - b.levelSequence || a.className.localeCompare(b.className));
}

export function ClassListReportPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { user } = useAuth();
  const toast = useToast();

  const [academicYearId, setAcademicYearId] = useState('');
  const [levelId, setLevelId] = useState('');
  const [classId, setClassId] = useState('');
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const clearPrintClass = () => document.body.classList.remove('printing-document');
    window.addEventListener('afterprint', clearPrintClass);
    return () => window.removeEventListener('afterprint', clearPrintClass);
  }, []);

  const { data: academicYears = [] } = useQuery({ queryKey: ['academic-years'], queryFn: fetchAcademicYears });
  const { data: levels = [] } = useQuery({ queryKey: ['levels'], queryFn: fetchLevels });
  const { data: classes = [] } = useQuery({
    queryKey: ['classes', levelId],
    queryFn: () => fetchClasses(levelId || undefined),
  });

  useEffect(() => {
    if (!academicYearId && academicYears.length > 0) {
      setAcademicYearId((academicYears.find((y) => y.isCurrent) || academicYears[0]).id);
    }
  }, [academicYears, academicYearId]);

  const { data: assignments = [], isLoading } = useQuery({
    queryKey: ['student-class-assignments', academicYearId],
    queryFn: () => fetchClassAssignments({ academicYearId }),
    enabled: !!academicYearId,
  });

  // Withdrawn/transferred/graduated students can still carry a lingering
  // assignment row for a past year — a roster only makes sense for students
  // who were actually active.
  const activeAssignments = useMemo(
    () => assignments.filter((a) => a.Student?.status === 'ACTIVE' && (!classId || a.Class?.id === classId)),
    [assignments, classId],
  );

  const handleLevelChange = (value) => {
    setLevelId(value);
    setClassId('');
  };

  const sortedClasses = useMemo(
    () =>
      classes
        .slice()
        .sort(
          (a, b) =>
            (a.Level?.sequenceOrder ?? Number.MAX_SAFE_INTEGER) - (b.Level?.sequenceOrder ?? Number.MAX_SAFE_INTEGER) ||
            a.name.localeCompare(b.name),
        ),
    [classes],
  );

  const classGroups = useMemo(() => groupByClass(activeAssignments), [activeAssignments]);

  const selectedYear = academicYears.find((y) => y.id === academicYearId);
  const scopeLabel = selectedYear ? selectedYear.name : '';
  const logoUrl = user?.schoolLogoUrl || null;

  const handleDownload = async (mode = 'download') => {
    setExporting(true);
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      generateClassListReportPdf({
        classGroups,
        schoolName: user?.schoolName,
        logoDataUrl,
        scopeLabel,
        mode,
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
        <span className="page-header-icon" aria-hidden="true"><RosterIcon /></span>
        <div className="page-header-text">
          <h2 className="report-page-title">Class List</h2>
          <p className="page-subhead">
            Every class&apos;s student roster for a selected academic year, grouped by level and class — print or
            download a copy for the whole school.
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

      <div className="fee-amount-scope-row">
        <div className="form-field">
          <label htmlFor="class-list-year">Academic year</label>
          <select id="class-list-year" value={academicYearId} onChange={(e) => setAcademicYearId(e.target.value)}>
            <option value="" disabled>Select year</option>
            {academicYears.map((y) => (
              <option key={y.id} value={y.id}>{y.name}{y.isCurrent ? ' (current)' : ''}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="class-list-level">Level</label>
          <select id="class-list-level" value={levelId} onChange={(e) => handleLevelChange(e.target.value)}>
            <option value="">All levels</option>
            {levels.map((l) => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="class-list-class">Class</label>
          <select id="class-list-class" value={classId} onChange={(e) => setClassId(e.target.value)}>
            <option value="">All classes</option>
            {sortedClasses.map((c) => (
              <option key={c.id} value={c.id}>{levelId ? c.name : (c.Level?.name ? `${c.Level.name} — ${c.name}` : c.name)}</option>
            ))}
          </select>
        </div>
      </div>

      {!academicYearId ? (
        <p className="cell-muted">Select an academic year to see class lists.</p>
      ) : isLoading ? (
        <p>Loading…</p>
      ) : (
        <>
          <div className="report-summary-grid">
            <div className="report-stat">
              <span className="report-stat-label">Classes</span>
              <span className="report-stat-value">{classGroups.length}</span>
            </div>
            <div className="report-stat">
              <span className="report-stat-label">Students</span>
              <span className="report-stat-value">{activeAssignments.length}</span>
            </div>
          </div>

          <div className="report-preview-toolbar">
            <p className="cell-muted">{scopeLabel}</p>
            <div className="row-actions">
              <button type="button" onClick={printReport} disabled={classGroups.length === 0}>Print</button>
              <button type="button" onClick={() => handleDownload('view')} disabled={exporting || classGroups.length === 0}>
                {exporting ? 'Preparing PDF…' : 'View PDF'}
              </button>
              <button type="button" onClick={() => handleDownload('download')} disabled={exporting || classGroups.length === 0}>
                {exporting ? 'Preparing PDF…' : 'Download PDF'}
              </button>
            </div>
          </div>

          {classGroups.length === 0 ? (
            <p className="cell-muted">No students are assigned to a class for this academic year yet.</p>
          ) : (
            classGroups.map((group) => (
              <div key={group.classId} className="table-scroll class-list-group">
                <div className="class-list-group-header">
                  <span className="class-list-group-icon" aria-hidden="true"><ClassesIcon /></span>
                  <h3>{group.levelName} — {group.className} <span className="cell-muted">({group.students.length})</span></h3>
                </div>
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Student</th>
                      <th>Student #</th>
                      <th>Gender</th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.students.map((student, index) => (
                      <tr key={student.id}>
                        <td className="cell-muted">{index + 1}</td>
                        <td>{student.fullName}</td>
                        <td className="cell-muted">{student.studentNumber}</td>
                        <td className="cell-muted">{student.gender || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="cell-muted class-list-group-total">Total: {group.students.length} student{group.students.length === 1 ? '' : 's'}</p>
              </div>
            ))
          )}

          <div className="report-print-area">
            <ClassListReportDocument
              classGroups={classGroups}
              schoolName={user?.schoolName}
              logoSrc={logoUrl}
              scopeLabel={scopeLabel}
            />
          </div>
        </>
      )}
    </div>
  );
}
