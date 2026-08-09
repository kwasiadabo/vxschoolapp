import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchPublicReportCardVerification } from './api';
import { formatDate } from '../../lib/formatDate';
import { getErrorMessage } from '../../lib/errorMessage';

const PROMOTION_LABELS = { PROMOTED: 'Promoted', REPEATED: 'Repeated' };

// Public, unauthenticated page — what a QR code printed on a report card
// opens when scanned with an ordinary phone camera. Deliberately shows a
// narrow summary only (see getPublicVerification on the backend): this
// confirms a printed card is genuine, it doesn't republish the full
// document to an anonymous visitor.
export function VerifyReportCardPage() {
  const { id } = useParams();

  const { data, isLoading, error } = useQuery({
    queryKey: ['public-report-card-verify', id],
    queryFn: () => fetchPublicReportCardVerification(id),
    retry: false,
  });

  return (
    <div className="verify-page">
      <div className="verify-card">
        {isLoading ? (
          <p className="cell-muted">Checking…</p>
        ) : error ? (
          <>
            <span className="verify-badge verify-badge-fail" aria-hidden="true">✕</span>
            <h2>Not verified</h2>
            <p className="cell-muted">{getErrorMessage(error, 'No published report card matches this code.')}</p>
          </>
        ) : (
          <>
            {data.schoolLogoUrl && <img src={data.schoolLogoUrl} alt="" className="verify-logo" />}
            <span className="verify-badge verify-badge-ok" aria-hidden="true">✓</span>
            <h2>Report card verified</h2>
            <p className="cell-muted">{data.schoolName}</p>

            <div className="verify-details">
              <div><span className="cell-muted">Student</span><strong>{data.studentFullName}</strong></div>
              {data.studentNumber && <div><span className="cell-muted">Student ID</span><strong>{data.studentNumber}</strong></div>}
              <div><span className="cell-muted">Class</span><strong>{data.className || '—'}</strong></div>
              <div><span className="cell-muted">Term</span><strong>{[data.termName, data.academicYearName].filter(Boolean).join(' — ') || '—'}</strong></div>
              <div><span className="cell-muted">Total Score</span><strong>{data.totalScore === null ? '—' : data.totalScore.toFixed(0)}</strong></div>
              {PROMOTION_LABELS[data.promotionStatus] && (
                <div><span className="cell-muted">Outcome</span><strong>{PROMOTION_LABELS[data.promotionStatus]}</strong></div>
              )}
              <div><span className="cell-muted">Published</span><strong>{formatDate(data.publishedAt)}</strong></div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
