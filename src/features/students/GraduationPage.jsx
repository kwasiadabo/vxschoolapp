import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchAcademicYears, fetchClasses } from '../academic/api';
import { fetchClassAssignments, graduateStudents } from './api';
import { Modal } from '../../components/Modal';
import { SearchableSelect } from '../../components/SearchableSelect';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PageCard } from '../../components/PageCard';
import { DatePicker } from '../../components/DatePicker';
import { ChevronIcon, GraduationIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];

export function GraduationPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();

  const [academicYearId, setAcademicYearId] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [dateModalOpen, setDateModalOpen] = useState(false);
  const [graduationDate, setGraduationDate] = useState('');

  const { data: academicYears = EMPTY_ARRAY } = useQuery({ queryKey: ['academic-years'], queryFn: fetchAcademicYears });
  const academicYearOptions = useMemo(
    () => academicYears.map((y) => ({ value: y.id, label: y.name })),
    [academicYears],
  );

  useEffect(() => {
    if (!academicYearId && academicYears.length > 0) {
      const current = academicYears.find((y) => y.isCurrent) || academicYears[0];
      setAcademicYearId(current.id);
    }
  }, [academicYears, academicYearId]);

  const { data: classes = EMPTY_ARRAY } = useQuery({ queryKey: ['classes'], queryFn: () => fetchClasses() });
  const graduatingClasses = useMemo(() => classes.filter((c) => c.isGraduatingClass), [classes]);
  const graduatingClassIds = useMemo(() => new Set(graduatingClasses.map((c) => c.id)), [graduatingClasses]);
  const classNameById = useMemo(() => new Map(classes.map((c) => [c.id, c.name])), [classes]);

  const { data: assignments = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['student-class-assignments', academicYearId],
    queryFn: () => fetchClassAssignments({ academicYearId }),
    enabled: !!academicYearId,
  });

  // Assignments aren't term-scoped (a class assignment covers a whole
  // academic year), so this page filters by year only — a "term" selector
  // would look like a filter but wouldn't actually change who's listed.
  const cohort = useMemo(
    () => assignments.filter((a) => graduatingClassIds.has(a.classId) && a.Student?.status === 'ACTIVE'),
    [assignments, graduatingClassIds],
  );

  // Default to "everyone in the cohort selected" whenever the list changes,
  // so graduating everyone is one click, with per-row opt-out still
  // available — same pattern as DebtorsReportPage's reminder-selection
  // default.
  useEffect(() => {
    setSelectedIds(cohort.map((a) => a.studentId));
  }, [cohort]);

  const allSelected = cohort.length > 0 && cohort.every((a) => selectedIds.includes(a.studentId));
  const toggleSelectAll = () => setSelectedIds(allSelected ? [] : cohort.map((a) => a.studentId));
  const toggleOne = (studentId) => setSelectedIds((prev) => (
    prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId]
  ));

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['students'] });
    queryClient.invalidateQueries({ queryKey: ['student-class-assignments'] });
  };

  const graduateMutation = useMutation({
    mutationFn: ({ studentIds, statusDate }) => graduateStudents({ studentIds, statusDate }),
    onSuccess: (result) => {
      invalidate();
      setDateModalOpen(false);
      toast.success(`Graduated ${result.graduatedCount} student${result.graduatedCount === 1 ? '' : 's'}.`);
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to graduate students.')),
  });

  const openDateModal = () => {
    setGraduationDate('');
    setDateModalOpen(true);
  };

  const handleSubmitGraduation = async (e) => {
    e.preventDefault();
    const ok = await confirm({
      title: 'Graduate these students?',
      message: `Graduate ${selectedIds.length} student${selectedIds.length === 1 ? '' : 's'} effective ${graduationDate}? `
        + 'This can be undone from Transfer / Withdrawal if needed.',
      confirmLabel: 'Graduate',
    });
    if (!ok) return;
    graduateMutation.mutate({ studentIds: selectedIds, statusDate: graduationDate });
  };

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><GraduationIcon /></span>
        <div className="page-header-text">
          <h2>Graduation</h2>
          <p className="page-subhead">
            JHS 3 students — whichever class(es) are flagged as the graduating class in Classes settings. Select who
            actually graduated and pick the effective date; graduating a student sets their status and removes them
            from the active roster.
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
          <div className="table-toolbar" style={{ width: '100%' }}>
            <div className="form-field-inline-label">
              <span id="graduation-academic-year-label">Academic year</span>
              <SearchableSelect
                options={academicYearOptions}
                value={academicYearId}
                onChange={setAcademicYearId}
                placeholder="Select academic year"
                ariaLabelledBy="graduation-academic-year-label"
              />
            </div>
            <div className="table-toolbar-actions">
              <button type="button" onClick={openDateModal} disabled={selectedIds.length === 0}>
                Graduate selected ({selectedIds.length})
              </button>
            </div>
          </div>
        </PageCard.Header>

        <PageCard.Body flush>
          {graduatingClasses.length === 0 ? (
            <p className="cell-muted" style={{ padding: '24px' }}>
              No class is flagged as the graduating class yet. Set this on the JHS 3 class in{' '}
              <Link to="/admin/classes">Classes settings</Link> first.
            </p>
          ) : isLoading ? (
            <p style={{ padding: '24px' }}>Loading…</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th><input type="checkbox" checked={allSelected} onChange={toggleSelectAll} disabled={cohort.length === 0} /></th>
                    <th>#</th><th>Student #</th><th>Name</th><th>Class</th>
                  </tr>
                </thead>
                <tbody>
                  {cohort.map((a, index) => (
                    <tr key={a.studentId}>
                      <td>
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(a.studentId)}
                          onChange={() => toggleOne(a.studentId)}
                        />
                      </td>
                      <td className="cell-muted">{index + 1}</td>
                      <td className="cell-muted">{a.Student?.studentNumber}</td>
                      <td>{a.Student?.fullName}</td>
                      <td className="cell-muted">{classNameById.get(a.classId) || '—'}</td>
                    </tr>
                  ))}
                  {cohort.length === 0 && (
                    <tr><td colSpan={5} className="cell-muted">No active JHS 3 students found for this academic year.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </PageCard.Body>
      </PageCard>

      <Modal open={dateModalOpen} onClose={() => setDateModalOpen(false)} title="Graduate students">
        <form className="modal-form" onSubmit={handleSubmitGraduation}>
          <p>Graduating {selectedIds.length} student{selectedIds.length === 1 ? '' : 's'}.</p>
          <div className="form-field">
            <label htmlFor="graduation-date">Graduation date</label>
            <DatePicker
              id="graduation-date"
              value={graduationDate}
              onChange={(e) => setGraduationDate(e.target.value)}
              disabled={graduateMutation.isPending}
              required
            />
          </div>
          <div className="modal-actions">
            <button type="button" onClick={() => setDateModalOpen(false)} disabled={graduateMutation.isPending}>Cancel</button>
            <button type="submit" disabled={graduateMutation.isPending || !graduationDate}>
              {graduateMutation.isPending ? 'Graduating…' : 'Graduate'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
