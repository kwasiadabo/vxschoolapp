import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchStudents } from './api';
import { fetchClasses } from '../academic/api';
import { EyeIcon, IdCardIcon, DirectoryIcon, ChevronIcon } from '../../app/AppLayout';
import { PageCard } from '../../components/PageCard';
import { StudentIdCardModal } from './StudentIdCardModal';

const STATUS_LABELS = {
  ACTIVE: 'Active',
  TRANSFERRED: 'Transferred',
  WITHDRAWN: 'Withdrawn',
  GRADUATED: 'Graduated',
};

const ADMISSION_STAGE_LABELS = {
  ENROLLED: 'Enrolled',
  CLASS_ASSIGNED: 'Admitted',
  ADMITTED: 'Fully admitted',
};

const emptyFilters = { search: '', status: 'all', classId: 'all' };

function classLabel(assignment) {
  if (!assignment?.Class) return '—';
  return assignment.Class.Level ? `${assignment.Class.name} (${assignment.Class.Level.name})` : assignment.Class.name;
}

export function DirectoryPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const [filters, setFilters] = useState(emptyFilters);
  const [idCardStudent, setIdCardStudent] = useState(null);

  const { data: students = [], isLoading } = useQuery({
    queryKey: ['students'],
    queryFn: () => fetchStudents(),
  });

  const { data: classes = [] } = useQuery({
    queryKey: ['classes'],
    queryFn: () => fetchClasses(),
  });

  // The API returns students ordered alphabetically by last name
  // (listStudents) — filtering preserves that order, no re-sort needed.
  const filteredStudents = useMemo(() => {
    const query = filters.search.trim().toLowerCase();
    return students.filter((student) => {
      if (query) {
        const matchesName = student.fullName.toLowerCase().includes(query);
        const matchesAdmission = student.studentNumber.toLowerCase().includes(query);
        if (!matchesName && !matchesAdmission) return false;
      }
      if (filters.status !== 'all' && student.status !== filters.status) return false;
      if (filters.classId !== 'all' && student.currentClassAssignment?.classId !== filters.classId) return false;
      return true;
    });
  }, [students, filters]);

  const hasActiveFilters = filters.search || filters.status !== 'all' || filters.classId !== 'all';

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><DirectoryIcon /></span>
        <div className="page-header-text">
          <h2>Directory</h2>
          <p className="page-subhead">
            Every student at the school in one searchable list — filter by status or class, and open a
            student&apos;s full profile from here.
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
          <div className="table-toolbar">
            <input
              className="table-search"
              placeholder="Search by name or student #"
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
            />
            <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
              <option value="all">All statuses</option>
              {Object.entries(STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
            <select className="class-level-select" value={filters.classId} onChange={(e) => setFilters({ ...filters, classId: e.target.value })}>
              <option value="all">All classes</option>
              {classes.map((klass) => (
                <option key={klass.id} value={klass.id}>{klass.name}</option>
              ))}
            </select>
            {hasActiveFilters && (
              <button type="button" onClick={() => setFilters(emptyFilters)}>Clear filters</button>
            )}
          </div>
        </PageCard.Header>

        <PageCard.Body flush>
          {isLoading ? (
            <p style={{ padding: '24px' }}>Loading…</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th></th>
                    <th>Student #</th>
                    <th>Name</th>
                    <th>Current class</th>
                    <th>Admission stage</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map((student, index) => (
                    <tr key={student.id}>
                      <td className="cell-muted">{index + 1}</td>
                      <td>
                        <span className="avatar avatar-sm">
                          {student.photoUrl ? <img src={student.photoUrl} alt="" /> : student.fullName.charAt(0)}
                        </span>
                      </td>
                      <td className="cell-muted">{student.studentNumber}</td>
                      <td>{student.fullName}</td>
                      <td>{classLabel(student.currentClassAssignment)}</td>
                      <td>
                        {student.status === 'ACTIVE' && (
                          <span className={`badge badge-stage-${student.admissionStage.toLowerCase()}`}>{ADMISSION_STAGE_LABELS[student.admissionStage]}</span>
                        )}
                      </td>
                      <td><span className={`badge badge-status-${student.status.toLowerCase()}`}>{STATUS_LABELS[student.status]}</span></td>
                      <td>
                        <div className="row-actions">
                          <Link
                            to={`/admin/students/directory/${student.id}`}
                            className="row-icon-btn row-icon-btn-view"
                            aria-label={`View ${student.fullName}`}
                            title="View"
                          >
                            <EyeIcon />
                          </Link>
                          <button
                            type="button"
                            className="row-icon-btn"
                            onClick={() => setIdCardStudent(student)}
                            aria-label={`View ID card for ${student.fullName}`}
                            title="ID card"
                          >
                            <IdCardIcon />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredStudents.length === 0 && (
                    <tr>
                      <td colSpan={8} className="cell-muted">No students match these filters.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </PageCard.Body>
      </PageCard>

      <StudentIdCardModal student={idCardStudent} onClose={() => setIdCardStudent(null)} />
    </div>
  );
}
