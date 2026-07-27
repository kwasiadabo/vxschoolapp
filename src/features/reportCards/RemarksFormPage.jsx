import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  fetchRemarks, updateRemarks, updateHeadteacherRemark, publishReportCard,
} from './api';
import { fetchClasses } from '../academic/api';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';

const EMPTY_ARRAY = [];
const PROMOTION_OPTIONS = [
  { value: 'NOT_APPLICABLE', label: 'Not applicable' },
  { value: 'PROMOTED', label: 'Promoted' },
  { value: 'REPEATED', label: 'Repeated' },
];

const emptyForm = {
  conduct: '',
  interest: '',
  classTeacherRemark: '',
  promotionStatus: 'NOT_APPLICABLE',
  promotedToClassId: '',
  nextTermStartDate: '',
};

export function RemarksFormPage() {
  const { hasRole } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();

  const studentId = searchParams.get('studentId') || '';
  const termId = searchParams.get('termId') || '';
  const classId = searchParams.get('classId') || '';
  const academicYearId = searchParams.get('academicYearId') || '';
  const studentName = searchParams.get('studentName') || 'Student';

  const canEditHeadteacherRemark = hasRole('HEAD_TEACHER', 'SCHOOL_ADMIN');

  const [form, setForm] = useState(emptyForm);
  const [headteacherRemark, setHeadteacherRemark] = useState('');

  const { data: allClasses = EMPTY_ARRAY } = useQuery({ queryKey: ['classes'], queryFn: () => fetchClasses() });
  const { data, isLoading } = useQuery({
    queryKey: ['report-card-remarks', studentId, termId],
    queryFn: () => fetchRemarks(studentId, termId),
    enabled: !!studentId && !!termId,
  });

  useEffect(() => {
    if (!data) return;
    setForm({
      conduct: data.conduct || '',
      interest: data.interest || '',
      classTeacherRemark: data.classTeacherRemark || '',
      promotionStatus: data.promotionStatus || 'NOT_APPLICABLE',
      promotedToClassId: data.promotedToClassId || '',
      nextTermStartDate: data.nextTermStartDate || '',
    });
    setHeadteacherRemark(data.headteacherRemark || '');
  }, [data]);

  const isPublished = data?.status === 'PUBLISHED';

  const saveMutation = useMutation({
    mutationFn: () => updateRemarks(studentId, termId, {
      conduct: form.conduct || null,
      interest: form.interest || null,
      classTeacherRemark: form.classTeacherRemark || null,
      promotionStatus: form.promotionStatus,
      promotedToClassId: form.promotionStatus === 'PROMOTED' ? (form.promotedToClassId || null) : null,
      nextTermStartDate: form.nextTermStartDate || null,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['report-card-remarks', studentId, termId] });
      toast.success('Remarks saved.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to save remarks.')),
  });

  const headteacherMutation = useMutation({
    mutationFn: () => updateHeadteacherRemark(studentId, termId, headteacherRemark || null),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['report-card-remarks', studentId, termId] });
      toast.success('Headteacher remark saved.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to save headteacher remark.')),
  });

  const publishMutation = useMutation({
    mutationFn: () => publishReportCard(studentId, termId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['report-card-remarks', studentId, termId] });
      toast.success('Report card published.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to publish report card.')),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    saveMutation.mutate();
  };

  const handleBack = () => {
    const params = new URLSearchParams({
      academicYearId, termId, classId,
    });
    navigate(`/admin/report-cards/generate?${params.toString()}`);
  };

  if (!studentId || !termId) {
    return <p className="cell-muted">Open this page from the Report Cards generator to edit a student&apos;s remarks.</p>;
  }

  return (
    <div>
      <div className="page-header-row">
        <h2>Remarks — {studentName}</h2>
      </div>
      <p className="dashboard-subhead">
        Conduct, interest, class teacher and headteacher remarks, promotion status, and next term&apos;s start date
        for this student&apos;s report card.
      </p>

      {isLoading ? (
        <p>Loading…</p>
      ) : (
        <>
          {isPublished && (
            <p className="cell-muted">This report card has been published and can no longer be edited.</p>
          )}

          <form className="modal-form" style={{ maxWidth: 560 }} onSubmit={handleSubmit}>
            <div className="form-field">
              <label htmlFor="remarks-conduct">Conduct</label>
              <input
                id="remarks-conduct"
                value={form.conduct}
                onChange={(e) => setForm({ ...form, conduct: e.target.value })}
                disabled={isPublished}
                placeholder="e.g. Obeys school rules at all times."
              />
            </div>
            <div className="form-field">
              <label htmlFor="remarks-interest">Interest</label>
              <input
                id="remarks-interest"
                value={form.interest}
                onChange={(e) => setForm({ ...form, interest: e.target.value })}
                disabled={isPublished}
                placeholder="e.g. Shows keen interest in all class activities."
              />
            </div>
            <div className="form-field">
              <label htmlFor="remarks-class-teacher">Class Teacher&apos;s Remarks</label>
              <textarea
                id="remarks-class-teacher"
                rows={3}
                value={form.classTeacherRemark}
                onChange={(e) => setForm({ ...form, classTeacherRemark: e.target.value })}
                disabled={isPublished}
              />
            </div>
            <div className="fee-amount-scope-row">
              <div className="form-field">
                <label htmlFor="remarks-promotion">Promotion status</label>
                <select
                  id="remarks-promotion"
                  value={form.promotionStatus}
                  onChange={(e) => setForm({ ...form, promotionStatus: e.target.value })}
                  disabled={isPublished}
                >
                  {PROMOTION_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
              {form.promotionStatus === 'PROMOTED' && (
                <div className="form-field">
                  <label htmlFor="remarks-promoted-to">Promoted to</label>
                  <select
                    id="remarks-promoted-to"
                    value={form.promotedToClassId}
                    onChange={(e) => setForm({ ...form, promotedToClassId: e.target.value })}
                    disabled={isPublished}
                  >
                    <option value="">Select class</option>
                    {allClasses.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              )}
              <div className="form-field">
                <label htmlFor="remarks-next-term">Next term starts</label>
                <input
                  id="remarks-next-term"
                  type="date"
                  value={form.nextTermStartDate || ''}
                  onChange={(e) => setForm({ ...form, nextTermStartDate: e.target.value })}
                  disabled={isPublished}
                />
              </div>
            </div>

            <div className="modal-actions">
              <button type="button" onClick={handleBack}>Back to report card</button>
              <button type="submit" disabled={saveMutation.isPending || isPublished}>
                {saveMutation.isPending ? 'Saving…' : 'Save remarks'}
              </button>
            </div>
          </form>

          {canEditHeadteacherRemark && (
            <form
              className="modal-form"
              style={{ maxWidth: 560 }}
              onSubmit={(e) => { e.preventDefault(); headteacherMutation.mutate(); }}
            >
              <h3>Headteacher&apos;s Remarks</h3>
              <div className="form-field">
                <label htmlFor="remarks-headteacher">Headteacher&apos;s remark</label>
                <textarea
                  id="remarks-headteacher"
                  rows={3}
                  value={headteacherRemark}
                  onChange={(e) => setHeadteacherRemark(e.target.value)}
                  disabled={isPublished}
                />
              </div>
              <div className="modal-actions">
                <button type="submit" disabled={headteacherMutation.isPending || isPublished}>
                  {headteacherMutation.isPending ? 'Saving…' : 'Save headteacher remark'}
                </button>
              </div>
            </form>
          )}

          {!isPublished && (
            <div className="modal-actions">
              <button
                type="button"
                onClick={async () => {
                  const ok = await confirm({
                    title: 'Publish this report card?',
                    message: 'It can no longer be edited afterward.',
                    confirmLabel: 'Publish',
                  });
                  if (ok) publishMutation.mutate();
                }}
                disabled={publishMutation.isPending}
              >
                {publishMutation.isPending ? 'Publishing…' : 'Publish report card'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
