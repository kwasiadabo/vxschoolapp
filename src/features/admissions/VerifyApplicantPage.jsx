import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchPublicApplicantVerification } from './api';
import { getErrorMessage } from '../../lib/errorMessage';

// Public, unauthenticated page — what a QR code printed on an offer letter
// opens when scanned. Same narrow-summary trust model as
// reportCards/VerifyReportCardPage.jsx.
export function VerifyApplicantPage() {
  const { id } = useParams();

  const { data, isLoading, error } = useQuery({
    queryKey: ['public-applicant-verify', id],
    queryFn: () => fetchPublicApplicantVerification(id),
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
            <p className="cell-muted">{getErrorMessage(error, 'No accepted application matches this code.')}</p>
          </>
        ) : (
          <>
            {data.schoolLogoUrl && <img src={data.schoolLogoUrl} alt="" className="verify-logo" />}
            <span className="verify-badge verify-badge-ok" aria-hidden="true">✓</span>
            <h2>Offer letter verified</h2>
            <p className="cell-muted">{data.schoolName}</p>

            <div className="verify-details">
              <div><span className="cell-muted">Pupil</span><strong>{data.studentFullName}</strong></div>
              {data.studentNumber && <div><span className="cell-muted">Student ID</span><strong>{data.studentNumber}</strong></div>}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
