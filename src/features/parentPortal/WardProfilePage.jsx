import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { fetchChildren } from './api';
import { formatDate } from '../../lib/formatDate';
import { formatGHS } from '../../lib/formatCurrency';

const EMPTY_ARRAY = [];

// Pre-school (Nursery/KG) only — Primary/JHS children don't have creche
// activities, same category check as activities/service.js.
const EARLY_YEARS_CATEGORIES = ['NURSERY', 'KG'];

const STATUS_LABELS = {
  ACTIVE: 'Active',
  TRANSFERRED: 'Transferred',
  WITHDRAWN: 'Withdrawn',
  GRADUATED: 'Graduated',
};

export function WardProfilePage() {
  const { studentId } = useParams();
  const { data: children = EMPTY_ARRAY, isLoading } = useQuery({ queryKey: ['parent-children'], queryFn: fetchChildren });
  const child = children.find((c) => c.id === studentId);

  if (isLoading) return <p>Loading…</p>;
  if (!child) return <p className="cell-muted">This child could not be found.</p>;

  return (
    <div>
      <Link to="/parent/children" className="back-link">← Back to My Children</Link>

      <div className="ward-profile-page">
        <div className="ward-profile-header">
          <span className="avatar avatar-lg">
            {child.photoUrl ? <img src={child.photoUrl} alt="" /> : child.fullName.charAt(0)}
          </span>
          <div>
            <h2 className="ward-profile-name">{child.fullName}</h2>
            <div className="student-profile-badges">
              <span className={`badge badge-status-${child.status.toLowerCase()}`}>
                {STATUS_LABELS[child.status]}
              </span>
              {child.className && <span className="badge">{child.className}</span>}
            </div>
          </div>
        </div>

        <dl className="ward-profile-details">
          <div>
            <dt>Student #</dt>
            <dd>{child.studentNumber}</dd>
          </div>
          <div>
            <dt>Gender</dt>
            <dd>{child.gender === 'MALE' ? 'Male' : 'Female'}</dd>
          </div>
          <div>
            <dt>Date of birth</dt>
            <dd>{formatDate(child.dateOfBirth)}</dd>
          </div>
          <div>
            <dt>Class</dt>
            <dd>{child.className || '—'}</dd>
          </div>
          <div>
            <dt>Admission date</dt>
            <dd>{formatDate(child.admissionDate)}</dd>
          </div>
          <div>
            <dt>Amount owed</dt>
            <dd className={child.balancePesewas > 0 ? 'cell-negative' : 'cell-positive'}>
              {formatGHS(Math.max(child.balancePesewas, 0))}
            </dd>
          </div>
          <div>
            <dt>Last payment</dt>
            <dd>
              {child.lastPaymentDate
                ? `${formatGHS(child.lastPaymentAmountPesewas)} on ${formatDate(child.lastPaymentDate)}`
                : 'No payments yet'}
            </dd>
          </div>
        </dl>

        <div className="ward-profile-actions">
          <Link to={`/parent/children/${child.id}/report-card`} className="ward-profile-action">
            <span className="ward-profile-action-title">Report Card</span>
            <span className="ward-profile-action-desc">Published term results</span>
          </Link>
          <Link to={`/parent/children/${child.id}/bills`} className="ward-profile-action">
            <span className="ward-profile-action-title">Bills</span>
            <span className="ward-profile-action-desc">Fee bills posted this term</span>
          </Link>
          <Link to={`/parent/children/${child.id}/levies`} className="ward-profile-action">
            <span className="ward-profile-action-title">Levies</span>
            <span className="ward-profile-action-desc">Levies, due dates &amp; payments</span>
          </Link>
          <Link to={`/parent/children/${child.id}/financial-statement`} className="ward-profile-action">
            <span className="ward-profile-action-title">Financial Statement</span>
            <span className="ward-profile-action-desc">Full billing &amp; payment history</span>
          </Link>
          <Link to={`/parent/children/${child.id}/attendance`} className="ward-profile-action">
            <span className="ward-profile-action-title">Attendance</span>
            <span className="ward-profile-action-desc">Present &amp; absent days</span>
          </Link>
          {EARLY_YEARS_CATEGORIES.includes(child.levelCategory) && (
            <Link to={`/parent/children/${child.id}/activities`} className="ward-profile-action">
              <span className="ward-profile-action-title">Daily Activities</span>
              <span className="ward-profile-action-desc">Creche activities &amp; teacher notes</span>
            </Link>
          )}
          <Link to={`/parent/children/${child.id}/transport`} className="ward-profile-action">
            <span className="ward-profile-action-title">Transport</span>
            <span className="ward-profile-action-desc">Bus, pickup point &amp; fee balance</span>
          </Link>
          <Link to={`/parent/children/${child.id}/incidents`} className="ward-profile-action">
            <span className="ward-profile-action-title">Incidents</span>
            <span className="ward-profile-action-desc">Reported incidents &amp; disciplinary actions</span>
          </Link>
          <Link to={`/parent/children/${child.id}/health`} className="ward-profile-action">
            <span className="ward-profile-action-title">Health</span>
            <span className="ward-profile-action-desc">Sick bay visits &amp; medication given</span>
          </Link>
          <Link to={`/parent/issues/new?studentId=${child.id}`} className="ward-profile-action">
            <span className="ward-profile-action-title">Raise an Issue</span>
            <span className="ward-profile-action-desc">Ask the school a question about {child.fullName.split(' ')[0]}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
