import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchApplicants, shortlistApplicant, rejectApplicant, acceptApplicant } from './api';
import { generateOfferLetterPdf, loadImageAsDataUrl } from './offerLetterPdf';
import { formatDate } from '../../lib/formatDate';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PageCard } from '../../components/PageCard';
import { ChevronIcon, EnrollmentIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];

const STAGE_LABELS = { APPLIED: 'New', SHORTLISTED: 'Shortlisted', REJECTED: 'Rejected' };
const STAGES = ['APPLIED', 'SHORTLISTED', 'REJECTED'];

// Staff-side review queue for the public admissions applicant pipeline (see
// backend/modules/admissions and the public ApplyPage). Accepting an
// applicant just clears them from this queue — from there they behave like
// any other in-progress admission and pick up directly in AdmissionPage's
// own "Admissions in progress" list, at the class-assignment step.
export function ApplicantsQueuePage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const [stage, setStage] = useState('APPLIED');
  const toast = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const { data: applicants = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['admissions-applicants', stage],
    queryFn: () => fetchApplicants(stage),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['admissions-applicants'] });

  const shortlistMutation = useMutation({
    mutationFn: (id) => shortlistApplicant(id),
    onSuccess: () => {
      invalidate();
      toast.success('Applicant shortlisted.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to shortlist applicant.')),
  });

  const rejectMutation = useMutation({
    mutationFn: (id) => rejectApplicant(id),
    onSuccess: () => {
      invalidate();
      toast.success('Application rejected.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to reject applicant.')),
  });

  const acceptMutation = useMutation({
    mutationFn: (id) => acceptApplicant(id),
    onSuccess: async (applicant) => {
      invalidate();
      queryClient.invalidateQueries({ queryKey: ['students'] });
      toast.success('Applicant accepted — continue their admission from the Admission page.');
      try {
        const logoDataUrl = user?.schoolLogoUrl ? await loadImageAsDataUrl(user.schoolLogoUrl) : null;
        await generateOfferLetterPdf({
          applicant,
          schoolName: user?.schoolName,
          schoolAddress: user?.schoolAddress,
          schoolPhone: user?.schoolPhone,
          schoolEmail: user?.schoolEmail,
          logoDataUrl,
        });
      } catch (err) {
        toast.error(getErrorMessage(err, 'Applicant accepted, but the offer letter could not be generated.'));
      }
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to accept applicant.')),
  });

  const busy = shortlistMutation.isPending || rejectMutation.isPending || acceptMutation.isPending;

  return (
    <div className="admission-page">
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><EnrollmentIcon /></span>
        <div className="page-header-text">
          <h2>Applicants</h2>
          <p className="page-subhead">
            Applications submitted through the school&apos;s public admissions form. Shortlist or reject as you
            review them, then accept to move a pupil into the Admission wizard.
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

      <div className="tabs">
        {STAGES.map((s) => (
          <button
            key={s}
            type="button"
            className={`tab-button${s === stage ? ' active' : ''}`}
            onClick={() => setStage(s)}
          >
            {STAGE_LABELS[s]}
          </button>
        ))}
      </div>

      <PageCard>
        <PageCard.Body flush>
          {isLoading ? (
            <p style={{ padding: '24px' }}>Loading…</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Name</th>
                    <th>Class applying for</th>
                    <th>Parent contact</th>
                    <th>Submitted</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {applicants.map((a, index) => (
                    <tr key={a.id}>
                      <td className="cell-muted">{index + 1}</td>
                      <td>{a.fullName}</td>
                      <td className="cell-muted">{a.desiredClassLabel || '—'}</td>
                      <td className="cell-muted">{a.father?.phone || a.mother?.phone || '—'}</td>
                      <td className="cell-muted">{a.applicationSubmittedAt ? formatDate(a.applicationSubmittedAt) : '—'}</td>
                      <td>
                        <div className="row-actions">
                          {stage === 'APPLIED' && (
                            <button type="button" disabled={busy} onClick={() => shortlistMutation.mutate(a.id)}>
                              Shortlist
                            </button>
                          )}
                          {stage !== 'REJECTED' && (
                            <>
                              <button type="button" disabled={busy} onClick={() => acceptMutation.mutate(a.id)}>
                                Accept
                              </button>
                              <button type="button" disabled={busy} onClick={() => rejectMutation.mutate(a.id)}>
                                Reject
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {applicants.length === 0 && (
                    <tr><td colSpan={6} className="cell-muted">No {STAGE_LABELS[stage].toLowerCase()} applicants.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </PageCard.Body>
      </PageCard>

      <p className="form-field-hint">
        Accepted an applicant? <Link to="/admin/students/admission">Continue their admission here</Link>.
      </p>
    </div>
  );
}
