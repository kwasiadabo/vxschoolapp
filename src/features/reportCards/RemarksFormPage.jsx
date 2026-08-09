import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  fetchRemarks, updateRemarks, updateHeadteacherRemark, publishReportCard,
} from './api';
import { fetchClasses } from '../academic/api';
import {
  BEHAVIOR_PROGRESS_FIELDS, GENERAL_COMMENTS_FIELDS, LEARNING_BEHAVIOUR_FIELDS, GROWTH_MINDSET_FIELDS,
} from './behaviorFields';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PageCard } from '../../components/PageCard';
import { CertificateIcon, ChevronIcon } from '../../app/AppLayout';
import { DatePicker } from '../../components/DatePicker';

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

// Builds a { [key]: '' } object from one of behaviorFields.js's fixed
// key-sets — the same shape whether seeding a blank form or normalizing
// whatever came back from the API (which may have null per key).
function emptyValues(fields) {
  return Object.fromEntries(fields.map(({ key }) => [key, '']));
}

function normalizeValues(saved, fields) {
  const base = emptyValues(fields);
  if (!saved) return base;
  fields.forEach(({ key }) => {
    if (saved[key] !== undefined && saved[key] !== null) base[key] = saved[key];
  });
  return base;
}

// A dozen-plus fields at once is a lot to scan — grouped behind a
// <details>/<summary> accordion, same collapsible pattern already used for
// PromotionPage's per-class groups (see index.css's .remarks-section).
function CommentsSection({
  title, hint, fields, values, onChange, disabled, defaultOpen,
}) {
  return (
    <details className="remarks-section" open={defaultOpen}>
      <summary>{title}</summary>
      <p className="form-field-hint">{hint}</p>
      <div className="remarks-section-body">
        {fields.map(({ key, label }) => (
          <div className="form-field" key={key}>
            <label htmlFor={`remarks-comment-${key}`}>{label}</label>
            <textarea
              id={`remarks-comment-${key}`}
              rows={2}
              value={values[key] || ''}
              onChange={(e) => onChange(key, e.target.value)}
              disabled={disabled}
            />
          </div>
        ))}
      </div>
    </details>
  );
}

function BehaviorProgressSection({
  values, onChange, disabled, defaultOpen,
}) {
  return (
    <details className="remarks-section" open={defaultOpen}>
      <summary>Behavior Progress</summary>
      <p className="form-field-hint">A 0-100 progress figure per category, printed as a bar on the report card.</p>
      <div className="remarks-behavior-grid">
        {BEHAVIOR_PROGRESS_FIELDS.map(({ key, label }) => (
          <div className="form-field" key={key}>
            <label htmlFor={`remarks-behavior-${key}`}>{label}</label>
            <input
              id={`remarks-behavior-${key}`}
              type="number"
              min="0"
              max="100"
              value={values[key] ?? ''}
              onChange={(e) => onChange(key, e.target.value)}
              disabled={disabled}
              placeholder="0–100"
            />
          </div>
        ))}
      </div>
    </details>
  );
}

export function RemarksFormPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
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
  const [behaviorProgress, setBehaviorProgress] = useState(() => emptyValues(BEHAVIOR_PROGRESS_FIELDS));
  const [generalComments, setGeneralComments] = useState(() => emptyValues(GENERAL_COMMENTS_FIELDS));
  const [learningBehaviourComments, setLearningBehaviourComments] = useState(() => emptyValues(LEARNING_BEHAVIOUR_FIELDS));
  const [growthMindsetComments, setGrowthMindsetComments] = useState(() => emptyValues(GROWTH_MINDSET_FIELDS));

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
    setBehaviorProgress(normalizeValues(data.behaviorProgress, BEHAVIOR_PROGRESS_FIELDS));
    setGeneralComments(normalizeValues(data.generalComments, GENERAL_COMMENTS_FIELDS));
    setLearningBehaviourComments(normalizeValues(data.learningBehaviourComments, LEARNING_BEHAVIOUR_FIELDS));
    setGrowthMindsetComments(normalizeValues(data.growthMindsetComments, GROWTH_MINDSET_FIELDS));
  }, [data]);

  const isPublished = data?.status === 'PUBLISHED';

  // Behavior progress numbers are typed as strings (native number input
  // value type) — blank stays null rather than being coerced to 0, which
  // would read as a real (and wrong) score.
  const saveMutation = useMutation({
    mutationFn: () => updateRemarks(studentId, termId, {
      conduct: form.conduct || null,
      interest: form.interest || null,
      classTeacherRemark: form.classTeacherRemark || null,
      promotionStatus: form.promotionStatus,
      promotedToClassId: form.promotionStatus === 'PROMOTED' ? (form.promotedToClassId || null) : null,
      nextTermStartDate: form.nextTermStartDate || null,
      behaviorProgress: Object.fromEntries(
        BEHAVIOR_PROGRESS_FIELDS.map(({ key }) => [key, behaviorProgress[key] === '' ? null : Number(behaviorProgress[key])]),
      ),
      generalComments: Object.fromEntries(GENERAL_COMMENTS_FIELDS.map(({ key }) => [key, generalComments[key] || null])),
      learningBehaviourComments: Object.fromEntries(
        LEARNING_BEHAVIOUR_FIELDS.map(({ key }) => [key, learningBehaviourComments[key] || null]),
      ),
      growthMindsetComments: Object.fromEntries(
        GROWTH_MINDSET_FIELDS.map(({ key }) => [key, growthMindsetComments[key] || null]),
      ),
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
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><CertificateIcon /></span>
        <div className="page-header-text">
          <h2>Remarks — {studentName}</h2>
          <p className="page-subhead">
            Conduct, interest, class teacher and headteacher remarks, promotion status, behavior progress, and
            comments for this student&apos;s report card. All of this prints straight onto the report card, so it&apos;s
            worth getting the wording right before publishing.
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

      {isLoading ? (
        <p>Loading…</p>
      ) : (
        <>
          <PageCard>
            <form onSubmit={handleSubmit}>
              {isPublished && (
                <PageCard.Header>
                  <p className="cell-muted">This report card has been published and can no longer be edited.</p>
                </PageCard.Header>
              )}
              <PageCard.Body style={{ maxWidth: 560 }} className="modal-form">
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
                    <DatePicker
                      id="remarks-next-term"
                      value={form.nextTermStartDate || ''}
                      onChange={(e) => setForm({ ...form, nextTermStartDate: e.target.value })}
                      disabled={isPublished}
                    />
                  </div>
                </div>

                <BehaviorProgressSection
                  values={behaviorProgress}
                  onChange={(key, value) => setBehaviorProgress((prev) => ({ ...prev, [key]: value }))}
                  disabled={isPublished}
                />
                <CommentsSection
                  title="General Comments"
                  hint="A short paragraph per category."
                  fields={GENERAL_COMMENTS_FIELDS}
                  values={generalComments}
                  onChange={(key, value) => setGeneralComments((prev) => ({ ...prev, [key]: value }))}
                  disabled={isPublished}
                />
                <CommentsSection
                  title="Comments on Learning Behaviour"
                  hint="A short paragraph per category."
                  fields={LEARNING_BEHAVIOUR_FIELDS}
                  values={learningBehaviourComments}
                  onChange={(key, value) => setLearningBehaviourComments((prev) => ({ ...prev, [key]: value }))}
                  disabled={isPublished}
                />
                <CommentsSection
                  title="Comments on Growth Mindset"
                  hint="A short paragraph per category."
                  fields={GROWTH_MINDSET_FIELDS}
                  values={growthMindsetComments}
                  onChange={(key, value) => setGrowthMindsetComments((prev) => ({ ...prev, [key]: value }))}
                  disabled={isPublished}
                />
              </PageCard.Body>

              <PageCard.Footer>
                <div className="modal-actions">
                  <button type="button" onClick={handleBack}>Back to report card</button>
                  <button type="submit" disabled={saveMutation.isPending || isPublished}>
                    {saveMutation.isPending ? 'Saving…' : 'Save remarks'}
                  </button>
                </div>
              </PageCard.Footer>
            </form>
          </PageCard>

          {canEditHeadteacherRemark && (
            <PageCard>
              <form onSubmit={(e) => { e.preventDefault(); headteacherMutation.mutate(); }}>
                <PageCard.Header>
                  <h3>Headteacher&apos;s Remarks</h3>
                </PageCard.Header>
                <PageCard.Body style={{ maxWidth: 560 }} className="modal-form">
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
                </PageCard.Body>
                <PageCard.Footer>
                  <div className="modal-actions">
                    <button type="submit" disabled={headteacherMutation.isPending || isPublished}>
                      {headteacherMutation.isPending ? 'Saving…' : 'Save headteacher remark'}
                    </button>
                  </div>
                </PageCard.Footer>
              </form>
            </PageCard>
          )}

          {!isPublished && (
            <PageCard>
              <PageCard.Footer>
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
              </PageCard.Footer>
            </PageCard>
          )}
        </>
      )}
    </div>
  );
}
