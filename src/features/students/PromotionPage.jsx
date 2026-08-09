import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchClassAssignments, promoteStudents, fetchPromotionPreview, confirmPromotion,
  fetchPromotionBatches, fetchPromotionBatchDetail,
} from './api';
import { fetchAcademicYears, fetchClasses } from '../academic/api';
import { Modal } from '../../components/Modal';
import { formatDateTime } from '../../lib/formatDate';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PageCard } from '../../components/PageCard';
import {
  ChevronIcon, EyeIcon, InfoIcon, LightbulbIcon, PromotionIcon,
} from '../../app/AppLayout';
import { useAuth } from '../../store/AuthContext';
import { printReport, useClearPrintClassAfterPrint } from '../accounting/usePrintDocument';
import { exportRowsAsCsv } from '../../lib/exportCsv';
import { loadImageAsDataUrl } from '../financials/billPdf';
import { generatePromotionBatchPdf } from './promotionPdf';

const EMPTY_ARRAY = [];
const emptyForm = { fromClassId: '', fromAcademicYearId: '', toClassId: '', toAcademicYearId: '' };
const OUTCOME_LABELS = { PROMOTED: 'Promoted', GRADUATED: 'Graduated', SKIPPED: 'Skipped' };

// ---- Bulk whole-school promotion ----

function BulkPromotionSection() {
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [selectedStudentIds, setSelectedStudentIds] = useState(new Set());
  const [showReview, setShowReview] = useState(false);

  const { data: preview, isLoading } = useQuery({
    queryKey: ['promotion-preview'],
    queryFn: fetchPromotionPreview,
  });

  // Default selection: every student in a class that actually has a
  // promotion mapping configured — classes with no mapping start with
  // nobody selected, since promoting them would just be recorded as
  // SKIPPED anyway.
  useEffect(() => {
    if (!preview?.open) return;
    const defaultIds = new Set();
    preview.classes.forEach((c) => {
      if (c.configured) c.students.forEach((s) => defaultIds.add(s.id));
    });
    setSelectedStudentIds(defaultIds);
  }, [preview]);

  const toggleStudent = (studentId) => {
    setSelectedStudentIds((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) next.delete(studentId);
      else next.add(studentId);
      return next;
    });
  };

  const toggleClass = (studentIds, checked) => {
    setSelectedStudentIds((prev) => {
      const next = new Set(prev);
      studentIds.forEach((id) => (checked ? next.add(id) : next.delete(id)));
      return next;
    });
  };

  const confirmMutation = useMutation({
    mutationFn: confirmPromotion,
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['promotion-preview'] });
      queryClient.invalidateQueries({ queryKey: ['promotion-batches'] });
      queryClient.invalidateQueries({ queryKey: ['student-class-assignments'] });
      toast.success(
        `Promoted ${result.promotedCount}, graduated ${result.graduatedCount}, skipped ${result.skippedCount}.`,
      );
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to run promotion.')),
  });

  const totalActiveStudents = useMemo(
    () => (preview?.classes || []).reduce((sum, c) => sum + c.students.length, 0),
    [preview],
  );

  const unconfiguredCount = useMemo(
    () => (preview?.classes || []).filter((c) => !c.configured).reduce((sum, c) => sum + c.students.length, 0),
    [preview],
  );

  const handlePromoteAllNow = async () => {
    const defaultIds = new Set();
    preview.classes.forEach((c) => {
      if (c.configured) c.students.forEach((s) => defaultIds.add(s.id));
    });

    const ok = await confirm({
      title: 'Promote the entire school?',
      message: `This will move ${defaultIds.size} active student${defaultIds.size === 1 ? '' : 's'} from ${preview.fromAcademicYear.name} into ${preview.toAcademicYear.name} — promoting them to their class's mapped next class, or graduating them if that class is marked final.`
        + (unconfiguredCount > 0 ? ` ${unconfiguredCount} student${unconfiguredCount === 1 ? '' : 's'} in a class with no mapping configured will be skipped.` : ''),
      confirmLabel: 'Promote everyone',
      tone: 'danger',
    });
    if (!ok) return;

    setSelectedStudentIds(defaultIds);
    confirmMutation.mutate({ studentIds: [...defaultIds] });
  };

  return (
    <PageCard>
      <PageCard.Header>
        <h3>Promote entire school</h3>
        <div className="promotion-instruction-card">
          <span className="promotion-instruction-card-icon" aria-hidden="true">
            <LightbulbIcon />
          </span>
          <p>
            Moves every selected student from their current class into that class's mapped "promotes to" class in the
            next academic year (set per-class under Academic Setup &gt; Classes), or graduates them if their class is
            marked as the final one. Untick anyone who should repeat the year instead — only checked students move
            up when you run this.
          </p>
        </div>
      </PageCard.Header>

      <PageCard.Body>
        {isLoading ? (
          <p>Loading…</p>
        ) : !preview?.open ? (
          <p className="cell-negative">{preview?.reason || 'Promotion is not available right now.'}</p>
        ) : (
          <>
            <p className="cell-muted">
              Current: <strong>{preview.currentTerm.name}</strong>, {preview.fromAcademicYear.name} — promoting into{' '}
              <strong>{preview.toAcademicYear.name}</strong>. {totalActiveStudents} active student{totalActiveStudents === 1 ? '' : 's'}{' '}
              across {preview.classes.length} class{preview.classes.length === 1 ? '' : 'es'}.
            </p>

            <div className="modal-actions" style={{ justifyContent: 'flex-start', marginBottom: '1.25rem' }}>
              <button type="button" onClick={handlePromoteAllNow} disabled={confirmMutation.isPending}>
                {confirmMutation.isPending ? 'Promoting…' : 'Promote all classes now'}
              </button>
              <button type="button" onClick={() => setShowReview((v) => !v)}>
                {showReview ? 'Hide' : 'Review'} class-by-class
              </button>
            </div>

            {showReview && (
            <>
            <p className="cell-muted">{selectedStudentIds.size} selected.</p>

            {preview.classes.map((klass) => {
              const studentIds = klass.students.map((s) => s.id);
              const allSelected = studentIds.length > 0 && studentIds.every((id) => selectedStudentIds.has(id));
              const targetLabel = klass.isGraduatingClass
                ? 'Graduates'
                : klass.nextClass ? `→ ${klass.nextClass.name}` : '⚠ Not configured';

              return (
                <details key={klass.classId} className="promotion-class-group" open={klass.students.length > 0}>
                  <summary>
                    <strong>{klass.className}</strong> <span className="cell-muted">({klass.levelName})</span>
                    {' — '}
                    <span className={klass.configured ? 'cell-muted' : 'cell-negative'}>{targetLabel}</span>
                    {' — '}
                    {klass.students.length} student{klass.students.length === 1 ? '' : 's'}
                  </summary>
                  {klass.students.length > 0 && (
                    <div className="table-scroll">
                      <table>
                        <thead>
                          <tr>
                            <th>
                              <input
                                type="checkbox"
                                checked={allSelected}
                                onChange={(e) => toggleClass(studentIds, e.target.checked)}
                                aria-label={`Select all students in ${klass.className}`}
                              />
                            </th>
                            <th>Student</th>
                            <th>Student #</th>
                          </tr>
                        </thead>
                        <tbody>
                          {klass.students.map((student) => (
                            <tr key={student.id}>
                              <td>
                                <input
                                  type="checkbox"
                                  checked={selectedStudentIds.has(student.id)}
                                  onChange={() => toggleStudent(student.id)}
                                />
                              </td>
                              <td>{student.fullName}</td>
                              <td className="cell-muted">{student.studentNumber}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </details>
              );
            })}

            <div className="modal-actions">
              <button
                type="button"
                disabled={confirmMutation.isPending || selectedStudentIds.size === 0}
                onClick={() => confirmMutation.mutate({ studentIds: [...selectedStudentIds] })}
              >
                {confirmMutation.isPending
                  ? 'Promoting…'
                  : `Promote ${selectedStudentIds.size} student${selectedStudentIds.size === 1 ? '' : 's'}`}
              </button>
            </div>
            </>
            )}
          </>
        )}
      </PageCard.Body>
    </PageCard>
  );
}

// ---- Advanced: manual single-class promotion (corrections/edge cases) ----

function ManualPromotionSection() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState(emptyForm);

  const { data: classes = EMPTY_ARRAY } = useQuery({ queryKey: ['classes'], queryFn: () => fetchClasses() });
  const { data: academicYears = EMPTY_ARRAY } = useQuery({ queryKey: ['academic-years'], queryFn: fetchAcademicYears });

  useEffect(() => {
    if (!form.fromAcademicYearId && academicYears.length > 0) {
      const current = academicYears.find((y) => y.isCurrent) || academicYears[0];
      setForm((prev) => (prev.fromAcademicYearId ? prev : { ...prev, fromAcademicYearId: current.id }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [academicYears]);

  const currentAcademicYear = academicYears.find((y) => y.id === form.fromAcademicYearId);

  const { data: sourceAssignments = EMPTY_ARRAY, isLoading: previewLoading } = useQuery({
    queryKey: ['student-class-assignments', form.fromClassId, form.fromAcademicYearId],
    queryFn: () => fetchClassAssignments({ classId: form.fromClassId, academicYearId: form.fromAcademicYearId }),
    enabled: !!(form.fromClassId && form.fromAcademicYearId),
  });

  const activePreview = useMemo(
    () => sourceAssignments.filter((a) => a.Student?.status === 'ACTIVE'),
    [sourceAssignments],
  );

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['student-class-assignments'] });

  const promoteMutation = useMutation({
    mutationFn: promoteStudents,
    onSuccess: (result) => {
      invalidate();
      setForm(emptyForm);
      toast.success(`Promoted ${result.promotedCount} student${result.promotedCount === 1 ? '' : 's'}.`);
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to promote students.'));
    },
  });

  const readyToPromote = form.fromClassId && form.fromAcademicYearId && form.toClassId && form.toAcademicYearId;
  const sameSelection = form.fromClassId === form.toClassId && form.fromAcademicYearId === form.toAcademicYearId;

  return (
    <details className="promotion-advanced">
      <summary><h3 style={{ display: 'inline' }}>Advanced: promote one class manually</h3></summary>
      <div className="promotion-instruction-card promotion-instruction-card-blue">
        <span className="promotion-instruction-card-icon" aria-hidden="true">
          <InfoIcon />
        </span>
        <p>
          Move every actively-assigned student from one class/year into another class/year — for one-off corrections
          (e.g. a mid-year transfer). Subject to the same rules as the bulk action: only in the third term, and only
          into an academic year after the source year. Use this for a single class needing a fix, not as a
          replacement for the bulk promotion above.
        </p>
      </div>

      <form
        className="inline-form"
        onSubmit={(e) => {
          e.preventDefault();
          promoteMutation.mutate(form);
        }}
      >
        <div className="form-field">
          <label>From year</label>
          <p className="form-field-static">{currentAcademicYear?.name || '—'}</p>
        </div>
        <div className="form-field">
          <label htmlFor="promo-from-class">From class</label>
          <select
            id="promo-from-class"
            value={form.fromClassId}
            onChange={(e) => setForm({ ...form, fromClassId: e.target.value })}
            disabled={promoteMutation.isPending}
            required
          >
            <option value="" disabled>Select class</option>
            {classes.map((klass) => (
              <option key={klass.id} value={klass.id}>{klass.name}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="promo-to-year">To year</label>
          <select
            id="promo-to-year"
            value={form.toAcademicYearId}
            onChange={(e) => setForm({ ...form, toAcademicYearId: e.target.value })}
            disabled={promoteMutation.isPending}
            required
          >
            <option value="" disabled>Select year</option>
            {academicYears.map((year) => (
              <option key={year.id} value={year.id}>{year.name}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="promo-to-class">To class</label>
          <select
            id="promo-to-class"
            value={form.toClassId}
            onChange={(e) => setForm({ ...form, toClassId: e.target.value })}
            disabled={promoteMutation.isPending}
            required
          >
            <option value="" disabled>Select class</option>
            {classes.map((klass) => (
              <option key={klass.id} value={klass.id}>{klass.name}</option>
            ))}
          </select>
        </div>
        <button type="submit" disabled={promoteMutation.isPending || !readyToPromote || sameSelection}>
          Promote {activePreview.length > 0 ? `${activePreview.length} student${activePreview.length === 1 ? '' : 's'}` : ''}
        </button>
      </form>

      {sameSelection && readyToPromote && (
        <p className="form-field-hint">Pick a different class or year to promote into.</p>
      )}

      {form.fromClassId && form.fromAcademicYearId && (
        <div className="table-scroll">
          <table>
            <thead>
              <tr><th>#</th><th>Student</th><th>Student #</th><th>Status</th></tr>
            </thead>
            <tbody>
              {previewLoading ? (
                <tr><td colSpan={4} className="cell-muted">Loading…</td></tr>
              ) : (
                <>
                  {sourceAssignments.map((a, index) => (
                    <tr key={a.id}>
                      <td className="cell-muted">{index + 1}</td>
                      <td>{a.Student?.fullName || '—'}</td>
                      <td className="cell-muted">{a.Student?.studentNumber || '—'}</td>
                      <td className="cell-muted">{a.Student?.status !== 'ACTIVE' ? `${a.Student.status} (skipped)` : 'Active'}</td>
                    </tr>
                  ))}
                  {sourceAssignments.length === 0 && (
                    <tr><td colSpan={4} className="cell-muted">No students are assigned to this class for this year.</td></tr>
                  )}
                </>
              )}
            </tbody>
          </table>
        </div>
      )}
    </details>
  );
}

// ---- Promotion history / analytics ----

function PromotionHistorySection() {
  const { user } = useAuth();
  const toast = useToast();
  const [openBatchId, setOpenBatchId] = useState(null);
  const [classFilter, setClassFilter] = useState('all');
  const [classSortDir, setClassSortDir] = useState('asc');

  useClearPrintClassAfterPrint();

  const { data: batches = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['promotion-batches'],
    queryFn: fetchPromotionBatches,
  });

  const { data: detail, isLoading: detailLoading } = useQuery({
    queryKey: ['promotion-batch-detail', openBatchId],
    queryFn: () => fetchPromotionBatchDetail(openBatchId),
    enabled: !!openBatchId,
  });

  // Reset the per-run filter/sort whenever a different (or no) batch is open
  // — otherwise a class filter picked while viewing one run would silently
  // carry over and hide rows the next time a different run is opened.
  useEffect(() => {
    setClassFilter('all');
    setClassSortDir('asc');
  }, [openBatchId]);

  const classOptions = useMemo(() => {
    if (!detail?.items) return EMPTY_ARRAY;
    return [...new Set(detail.items.map((item) => item.fromClassName).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  }, [detail]);

  const displayedItems = useMemo(() => {
    if (!detail?.items) return EMPTY_ARRAY;
    const filtered = classFilter === 'all'
      ? detail.items
      : detail.items.filter((item) => item.fromClassName === classFilter);
    return [...filtered].sort((a, b) => {
      const cmp = (a.fromClassName || '').localeCompare(b.fromClassName || '');
      return classSortDir === 'asc' ? cmp : -cmp;
    });
  }, [detail, classFilter, classSortDir]);

  const toggleClassSort = () => setClassSortDir((dir) => (dir === 'asc' ? 'desc' : 'asc'));

  const handleExportCsv = () => exportRowsAsCsv({
    filename: `promotion-run-${openBatchId}`,
    columns: [
      { label: 'Student', accessor: (r) => r.studentName },
      { label: 'Student #', accessor: (r) => r.studentNumber },
      { label: 'From class', accessor: (r) => r.fromClassName },
      { label: 'To class', accessor: (r) => r.toClassName || '' },
      { label: 'Outcome', accessor: (r) => OUTCOME_LABELS[r.outcome] || r.outcome },
      { label: 'Reason', accessor: (r) => r.skipReason || '' },
    ],
    rows: displayedItems,
  });

  const handleDownloadPdf = async () => {
    try {
      const logoDataUrl = await loadImageAsDataUrl(user?.schoolLogoUrl);
      generatePromotionBatchPdf({
        schoolName: user?.schoolName,
        logoDataUrl,
        batch: detail.batch,
        byClass: detail.byClass,
        items: displayedItems,
        filenameParts: [detail.batch.toAcademicYear?.name],
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate PDF.'));
    }
  };

  return (
    <PageCard>
      <PageCard.Header className="page-card-header-compact">
        <h3>Promotion history</h3>
      </PageCard.Header>
      <PageCard.Body flush>
        {isLoading ? (
          <p style={{ padding: '24px' }}>Loading…</p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Date</th><th>From year</th><th>To year</th><th>Run by</th>
                  <th className="cell-amount">Promoted</th><th className="cell-amount">Graduated</th><th className="cell-amount">Skipped</th>
                  <th className="promotion-history-view-col"></th>
                </tr>
              </thead>
              <tbody>
                {batches.map((batch) => (
                  <tr key={batch.id}>
                    <td>{formatDateTime(batch.createdAt)}</td>
                    <td className="cell-muted">{batch.fromAcademicYear?.name}</td>
                    <td className="cell-muted">{batch.toAcademicYear?.name}</td>
                    <td className="cell-muted">{batch.runBy?.fullName || batch.runBy?.email || '—'}</td>
                    <td className="cell-amount">{batch.promotedCount}</td>
                    <td className="cell-amount">{batch.graduatedCount}</td>
                    <td className="cell-amount">{batch.skippedCount}</td>
                    <td className="promotion-history-view-col">
                      <div className="row-actions">
                        <button
                          type="button"
                          className="row-icon-btn row-icon-btn-view"
                          onClick={() => setOpenBatchId(batch.id)}
                          aria-label={`View promotion run from ${formatDateTime(batch.createdAt)}`}
                          title="View"
                        >
                          <EyeIcon />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {batches.length === 0 && (
                  <tr>
                    <td colSpan={8} className="cell-muted">No promotion runs recorded yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </PageCard.Body>

      <Modal
        open={!!openBatchId}
        onClose={() => setOpenBatchId(null)}
        title="Promotion run detail"
        xwide
        panelClassName="promotion-history-modal"
      >
        {detailLoading ? (
          <p className="cell-muted">Loading…</p>
        ) : detail && (
          <>
            <div className="report-preview-toolbar">
              <p className="cell-muted">
                {detail.batch.fromAcademicYear?.name} → {detail.batch.toAcademicYear?.name} — {formatDateTime(detail.batch.createdAt)}
                {detail.batch.runBy ? ` — run by ${detail.batch.runBy.fullName || detail.batch.runBy.email}` : ''}
              </p>
              <div className="row-actions">
                <button type="button" onClick={printReport}>Print</button>
                <button type="button" onClick={handleExportCsv}>Export CSV</button>
                <button type="button" onClick={handleDownloadPdf}>Download PDF</button>
              </div>
            </div>

            <div className="promotion-history-table-title"><h4>By class</h4></div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Class</th><th>Level</th>
                    <th className="cell-amount">Promoted</th><th className="cell-amount">Graduated</th><th className="cell-amount">Skipped</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.byClass.map((row) => (
                    <tr key={row.classId}>
                      <td>{row.className}</td>
                      <td className="cell-muted">{row.levelName}</td>
                      <td className="cell-amount">{row.promotedCount}</td>
                      <td className="cell-amount">{row.graduatedCount}</td>
                      <td className="cell-amount">{row.skippedCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <hr className="promotion-history-table-divider" />

            <div className="promotion-history-table-title"><h4>Students</h4></div>
            <div className="form-field promotion-history-class-filter">
              <label htmlFor="promotion-history-class-filter">Filter by class</label>
              <select
                id="promotion-history-class-filter"
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
              >
                <option value="all">All classes</option>
                {classOptions.map((className) => (
                  <option key={className} value={className}>{className}</option>
                ))}
              </select>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>#</th><th>Student</th><th>Student #</th>
                    <th
                      className="promotion-history-sortable-th"
                      onClick={toggleClassSort}
                      aria-sort={classSortDir === 'asc' ? 'ascending' : 'descending'}
                    >
                      From {classSortDir === 'asc' ? '▲' : '▼'}
                    </th>
                    <th>To</th><th>Outcome</th><th>Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {displayedItems.map((item, index) => (
                    <tr key={item.studentId}>
                      <td className="cell-muted">{index + 1}</td>
                      <td>{item.studentName}</td>
                      <td className="cell-muted">{item.studentNumber}</td>
                      <td className="cell-muted">{item.fromClassName}</td>
                      <td className="cell-muted">{item.toClassName || '—'}</td>
                      <td>{OUTCOME_LABELS[item.outcome]}</td>
                      <td className="cell-muted">{item.skipReason || '—'}</td>
                    </tr>
                  ))}
                  {displayedItems.length === 0 && (
                    <tr>
                      <td colSpan={7} className="cell-muted">No students match this filter.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <hr className="promotion-history-table-divider" />
          </>
        )}
      </Modal>
    </PageCard>
  );
}

export function PromotionPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><PromotionIcon /></span>
        <div className="page-header-text">
          <h2>Promotion</h2>
          <p className="page-subhead">
            Move students up to the next class at the end of the academic year. Promote the whole school at once,
            handle one-off corrections for a single class, and review past promotion runs below.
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

      <BulkPromotionSection />
      <ManualPromotionSection />
      <PromotionHistorySection />
    </div>
  );
}
