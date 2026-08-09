import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchStudents, updateStudent } from './api';
import { EnrollmentReportDocument } from './EnrollmentReportDocument';
import { generateEnrollmentReportPdf } from './enrollmentReportPdf';
import { loadImageAsDataUrl } from '../financials/billPdf';
import { printReport, useClearPrintClassAfterPrint } from '../accounting/usePrintDocument';
import { formatDate } from '../../lib/formatDate';
import { Modal } from '../../components/Modal';
import { StudentForm, emptyStudentForm, studentFormFromRecord } from './StudentForm';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PencilIcon, EnrollmentIcon, ChevronIcon } from '../../app/AppLayout';
import { PageCard } from '../../components/PageCard';
import { DatePicker } from '../../components/DatePicker';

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

const earliestAdmissionDate = () => '2000-01-01';
const today = () => new Date().toISOString().slice(0, 10);
const emptyFilters = { search: '', from: earliestAdmissionDate(), to: today() };

export function EnrollmentPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { user } = useAuth();
  const toast = useToast();
  useClearPrintClassAfterPrint();

  const [modalMode, setModalMode] = useState(null); // null | 'edit' — creation happens via Admission, not here
  const [editingId, setEditingId] = useState(null);
  const [editingPhotoUrl, setEditingPhotoUrl] = useState(null);
  const [form, setForm] = useState(emptyStudentForm);
  const [filters, setFilters] = useState(emptyFilters);
  const [exporting, setExporting] = useState(false);
  const [showReportPreview, setShowReportPreview] = useState(false);
  const queryClient = useQueryClient();

  const { data: students = [], isLoading } = useQuery({
    queryKey: ['students'],
    queryFn: () => fetchStudents(),
  });

  const filteredStudents = useMemo(() => {
    const query = filters.search.trim().toLowerCase();
    return students.filter((student) => {
      if (filters.from && student.admissionDate < filters.from) return false;
      if (filters.to && student.admissionDate > filters.to) return false;
      if (!query) return true;
      const matchesName = student.fullName.toLowerCase().includes(query);
      const matchesAdmission = student.studentNumber.toLowerCase().includes(query);
      return matchesName || matchesAdmission;
    });
  }, [students, filters]);

  const logoUrl = user?.schoolLogoUrl || null;

  const handleDownload = async () => {
    setExporting(true);
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      generateEnrollmentReportPdf({
        students: filteredStudents,
        schoolName: user?.schoolName,
        logoDataUrl,
        from: filters.from,
        to: filters.to,
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate PDF.'));
    } finally {
      setExporting(false);
    }
  };

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['students'] });
  const closeModal = () => setModalMode(null);

  const updateMutation = useMutation({
    mutationFn: ({ studentId, payload }) => updateStudent(studentId, payload),
    onSuccess: () => {
      invalidate();
      closeModal();
      toast.success('Student updated.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to update student.'));
    },
  });

  const openEditModal = (student) => {
    setEditingId(student.id);
    setEditingPhotoUrl(student.photoUrl);
    setForm(studentFormFromRecord(student));
    setModalMode('edit');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    updateMutation.mutate({ studentId: editingId, payload: form });
  };

  const saving = updateMutation.isPending;

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><EnrollmentIcon /></span>
        <div className="page-header-text">
          <h2>Enrollment</h2>
          <p className="page-subhead">
            Every enrolled student — edit their details, review their admission stage, and print or download
            the enrollment report for a date range.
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
          <div className="table-toolbar-stack">
            <div className="table-toolbar">
              <input
                className="table-search"
                placeholder="Search by name or student #"
                value={filters.search}
                onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              />
              <div className="form-field">
                <label htmlFor="enrollment-from">Admission date from</label>
                <DatePicker
                  id="enrollment-from"
                  value={filters.from}
                  onChange={(e) => setFilters({ ...filters, from: e.target.value })}
                />
              </div>
              <div className="form-field">
                <label htmlFor="enrollment-to">to</label>
                <DatePicker
                  id="enrollment-to"
                  value={filters.to}
                  onChange={(e) => setFilters({ ...filters, to: e.target.value })}
                />
              </div>
              <button type="button" onClick={() => setFilters(emptyFilters)}>Clear filters</button>
            </div>
            <div className="table-toolbar-actions">
              <button type="button" className="button-info" onClick={() => setShowReportPreview(true)}>Print / Download</button>
            </div>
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
                    <th className="table-index-col">#</th>
                    <th></th>
                    <th>Student #</th>
                    <th>Name</th>
                    <th>Gender</th>
                    <th>DoB</th>
                    <th>Admission date</th>
                    <th>Admission stage</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map((student, index) => (
                    <tr key={student.id}>
                      <td className="cell-muted table-index-col">{index + 1}</td>
                      <td>
                        <span className="avatar avatar-sm">
                          {student.photoUrl ? <img src={student.photoUrl} alt="" /> : student.firstName.charAt(0)}
                        </span>
                      </td>
                      <td className="cell-muted">{student.studentNumber}</td>
                      <td>{student.fullName}</td>
                      <td>{student.gender === 'MALE' ? 'Male' : 'Female'}</td>
                      <td className="cell-muted">{formatDate(student.dateOfBirth)}</td>
                      <td className="cell-muted">{formatDate(student.admissionDate)}</td>
                      <td><span className={`badge badge-stage-${student.admissionStage.toLowerCase()}`}>{ADMISSION_STAGE_LABELS[student.admissionStage]}</span></td>
                      <td><span className={`badge badge-status-${student.status.toLowerCase()}`}>{STATUS_LABELS[student.status]}</span></td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="row-icon-btn row-icon-btn-edit"
                            onClick={() => openEditModal(student)}
                            aria-label={`Edit ${student.fullName}`}
                            title="Edit"
                          >
                            <PencilIcon />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredStudents.length === 0 && (
                    <tr>
                      <td colSpan={10} className="cell-muted">No students match this search.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </PageCard.Body>
      </PageCard>

      <Modal
        open={modalMode !== null}
        onClose={closeModal}
        title="Edit student"
        xwide
      >
        <form className="modal-form modal-form-grid modal-form-grid-3" onSubmit={handleSubmit}>
          <StudentForm form={form} onChange={setForm} disabled={saving} existingPhotoUrl={editingPhotoUrl} />
          <div className="modal-actions">
            <button type="button" onClick={closeModal} disabled={saving}>Cancel</button>
            <button type="submit" disabled={saving}>Save changes</button>
          </div>
        </form>
      </Modal>

      <Modal
        open={showReportPreview}
        onClose={() => setShowReportPreview(false)}
        title="Enrollment Report"
        wide
      >
        <div className="report-preview-toolbar">
          <p className="cell-muted">
            {filters.from} – {filters.to} — {filteredStudents.length} student{filteredStudents.length === 1 ? '' : 's'}
          </p>
          <div className="row-actions">
            <button type="button" onClick={printReport}>Print</button>
            <button type="button" onClick={handleDownload} disabled={exporting}>
              {exporting ? 'Preparing PDF…' : 'Download PDF'}
            </button>
          </div>
        </div>
        <EnrollmentReportDocument
          students={filteredStudents}
          schoolName={user?.schoolName}
          logoSrc={logoUrl}
          from={filters.from}
          to={filters.to}
        />
      </Modal>
    </div>
  );
}
