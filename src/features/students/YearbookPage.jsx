import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchClassAssignments } from './api';
import { fetchAcademicYears, fetchClasses, fetchLevels } from '../academic/api';
import { calculateAge, formatDateOrDash } from '../../lib/formatDate';
import { PageCard } from '../../components/PageCard';
import { EyeIcon, YearbookIcon, ChevronIcon } from '../../app/AppLayout';
import { useAuth } from '../../store/AuthContext';
import { isValidHexColor, getOnColor } from '../../lib/colorContrast';
import { DEFAULT_BRAND_COLOR, DEFAULT_BRAND_COLOR_SECONDARY } from './idCardTemplates/shared';

const EMPTY_ARRAY = [];

// Mirrors ClassListReportPage's own groupByClass — same shape, same
// level-sequence-then-name ordering — but kept as its own local copy per
// this codebase's convention rather than sharing a util for a two-caller function.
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
      students: group.students.slice().sort((a, b) => (a.fullName || '').localeCompare(b.fullName || '')),
    }))
    .sort((a, b) => a.levelSequence - b.levelSequence || a.className.localeCompare(b.className));
}

function YearbookCard({ student }) {
  const age = calculateAge(student.dateOfBirth)?.years;

  return (
    <div className="yearbook-card">
      <Link
        to={`/admin/students/directory/${student.id}`}
        className="row-icon-btn row-icon-btn-view yearbook-card-view"
        aria-label={`View ${student.fullName}`}
        title="View profile"
      >
        <EyeIcon />
      </Link>

      <span className="avatar avatar-md yearbook-card-avatar">
        {student.photoUrl ? <img src={student.photoUrl} alt="" /> : student.fullName.charAt(0)}
      </span>

      <p className="yearbook-card-name">{student.fullName}</p>
      <p className="yearbook-card-number">{student.studentNumber}</p>

      <dl className="yearbook-card-meta">
        <div>
          <dt>Gender</dt>
          <dd>{student.gender === 'MALE' ? 'Male' : 'Female'}</dd>
        </div>
        <div>
          <dt>Age</dt>
          <dd>{age ?? '—'}</dd>
        </div>
      </dl>
      <p className="yearbook-card-dob">Born {formatDateOrDash(student.dateOfBirth)}</p>
    </div>
  );
}

export function YearbookPage() {
  const { user } = useAuth();
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const [academicYearId, setAcademicYearId] = useState('');
  const [levelId, setLevelId] = useState('');
  const [classId, setClassId] = useState('');
  const [search, setSearch] = useState('');

  // Same school-branding pattern as the ID cards / report cards: fall back
  // to the app's default brand pair until a school picks its own, rather
  // than leaving the cards colorless.
  const brandPrimary = isValidHexColor(user?.schoolBrandColor) ? user.schoolBrandColor : DEFAULT_BRAND_COLOR;
  const brandSecondary = isValidHexColor(user?.schoolBrandColorSecondary)
    ? user.schoolBrandColorSecondary
    : DEFAULT_BRAND_COLOR_SECONDARY;
  const brandStyle = {
    '--yb-primary': brandPrimary,
    '--yb-secondary': brandSecondary,
    '--yb-on-primary': getOnColor(brandPrimary),
  };

  const { data: academicYears = EMPTY_ARRAY } = useQuery({ queryKey: ['academic-years'], queryFn: fetchAcademicYears });
  const { data: levels = EMPTY_ARRAY } = useQuery({ queryKey: ['levels'], queryFn: fetchLevels });
  const { data: classes = EMPTY_ARRAY } = useQuery({
    queryKey: ['classes', levelId],
    queryFn: () => fetchClasses(levelId || undefined),
  });

  useEffect(() => {
    if (!academicYearId && academicYears.length > 0) {
      setAcademicYearId((academicYears.find((y) => y.isCurrent) || academicYears[0]).id);
    }
  }, [academicYears, academicYearId]);

  const { data: assignments = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['student-class-assignments', academicYearId],
    queryFn: () => fetchClassAssignments({ academicYearId }),
    enabled: !!academicYearId,
  });

  const handleLevelChange = (value) => {
    setLevelId(value);
    setClassId('');
  };

  const sortedClasses = useMemo(
    () => classes.slice().sort(
      (a, b) => (a.Level?.sequenceOrder ?? Number.MAX_SAFE_INTEGER) - (b.Level?.sequenceOrder ?? Number.MAX_SAFE_INTEGER)
        || a.name.localeCompare(b.name),
    ),
    [classes],
  );

  // A yearbook is a snapshot of who was actually in the class that year —
  // same ACTIVE-only convention as the Class List report, so a lingering
  // assignment row from a since-withdrawn/transferred student doesn't
  // appear as if they're still enrolled.
  const activeAssignments = useMemo(
    () => assignments.filter((a) => a.Student?.status === 'ACTIVE' && (!classId || a.Class?.id === classId)),
    [assignments, classId],
  );

  const searchedAssignments = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return activeAssignments;
    return activeAssignments.filter(
      (a) => a.Student?.fullName.toLowerCase().includes(query) || a.Student?.studentNumber.toLowerCase().includes(query),
    );
  }, [activeAssignments, search]);

  const classGroups = useMemo(() => groupByClass(searchedAssignments), [searchedAssignments]);
  const selectedYear = academicYears.find((y) => y.id === academicYearId);

  return (
    <div style={brandStyle}>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><YearbookIcon /></span>
        <div className="page-header-text">
          <h2>Yearbook</h2>
          <p className="page-subhead">
            Every student&apos;s photo for a selected academic year, grouped by class — browse the whole school or
            filter down to one class at a time.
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
              <label htmlFor="yearbook-year">Academic year</label>
              <select id="yearbook-year" value={academicYearId} onChange={(e) => setAcademicYearId(e.target.value)}>
                <option value="" disabled>Select year</option>
                {academicYears.map((y) => (
                  <option key={y.id} value={y.id}>{y.name}{y.isCurrent ? ' (current)' : ''}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="yearbook-level">Level</label>
              <select id="yearbook-level" value={levelId} onChange={(e) => handleLevelChange(e.target.value)}>
                <option value="">All levels</option>
                {levels.map((l) => (
                  <option key={l.id} value={l.id}>{l.name}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="yearbook-class">Class</label>
              <select id="yearbook-class" className="class-level-select" value={classId} onChange={(e) => setClassId(e.target.value)}>
                <option value="">All classes</option>
                {sortedClasses.map((c) => (
                  <option key={c.id} value={c.id}>{levelId ? c.name : (c.Level?.name ? `${c.Level.name} — ${c.name}` : c.name)}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="yearbook-search">Search</label>
              <input
                id="yearbook-search"
                className="filter-search"
                placeholder="Search by name or student #"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </PageCard.Header>

        <PageCard.Body>
          {!academicYearId ? (
            <p className="cell-muted">Select an academic year to browse the yearbook.</p>
          ) : isLoading ? (
            <p>Loading…</p>
          ) : (
            <>
              <div className="report-summary-grid">
                <div className="report-stat">
                  <span className="report-stat-label">Academic year</span>
                  <span className="report-stat-value">{selectedYear?.name || '—'}</span>
                </div>
                <div className="report-stat">
                  <span className="report-stat-label">Classes</span>
                  <span className="report-stat-value">{classGroups.length}</span>
                </div>
                <div className="report-stat">
                  <span className="report-stat-label">Students</span>
                  <span className="report-stat-value">{searchedAssignments.length}</span>
                </div>
              </div>

              {classGroups.length === 0 ? (
                <p className="cell-muted">No students match this selection.</p>
              ) : (
                classGroups.map((group) => (
                  <div key={group.classId} className="yearbook-group">
                    <h3 className="yearbook-group-heading">
                      {group.levelName} — {group.className}
                      <span className="cell-muted"> ({group.students.length})</span>
                    </h3>
                    <div className="yearbook-grid">
                      {group.students.map((student) => (
                        <YearbookCard key={student.id} student={student} />
                      ))}
                    </div>
                  </div>
                ))
              )}
            </>
          )}
        </PageCard.Body>
      </PageCard>
    </div>
  );
}
