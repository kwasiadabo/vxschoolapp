import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { fetchChildren, fetchChildDailyActivities } from './api';
import { fetchAcademicYears, fetchTerms } from '../academic/api';
import { formatDate } from '../../lib/formatDate';
import { PageCard } from '../../components/PageCard';
import { ChevronIcon, DiaryIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];

const RATING_LABELS = {
  STRUGGLED: 'Struggled',
  NEEDS_SUPPORT: 'Needs Support',
  OKAY: 'Okay',
  GOOD: 'Good',
  EXCELLENT: 'Excellent',
};

export function ChildActivitiesPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { studentId } = useParams();

  const [academicYearId, setAcademicYearId] = useState('');
  const [termId, setTermId] = useState('');

  const { data: children = EMPTY_ARRAY } = useQuery({ queryKey: ['parent-children'], queryFn: fetchChildren });
  const child = children.find((c) => c.id === studentId);

  const { data: academicYears = EMPTY_ARRAY } = useQuery({ queryKey: ['academic-years'], queryFn: fetchAcademicYears });
  const { data: terms = EMPTY_ARRAY } = useQuery({
    queryKey: ['terms', academicYearId],
    queryFn: () => fetchTerms(academicYearId),
    enabled: !!academicYearId,
  });

  useEffect(() => {
    if (!academicYearId && academicYears.length > 0) {
      setAcademicYearId((academicYears.find((y) => y.isCurrent) || academicYears[0]).id);
    }
  }, [academicYears, academicYearId]);

  useEffect(() => {
    setTermId('');
  }, [academicYearId]);

  useEffect(() => {
    if (!termId && terms.length > 0) {
      setTermId((terms.find((t) => t.isCurrent) || terms[0]).id);
    }
  }, [terms, termId]);

  const enabled = !!studentId && !!termId;
  const { data: days = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['parent-child-daily-activities', studentId, termId],
    queryFn: () => fetchChildDailyActivities(studentId, termId),
    enabled,
  });

  return (
    <div>
      <Link to={`/parent/children/${studentId}`} className="back-link">← Back to {child?.fullName || 'profile'}</Link>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><DiaryIcon /></span>
        <div className="page-header-text">
          <h2>Daily Activities — {child?.fullName || ''}</h2>
          <p className="page-subhead">
            What {child?.fullName?.split(' ')[0] || 'your child'} got up to each day at creche. Pick a term below to see
            the rating and any note the teacher left, activity by activity, day by day.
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

      <div className="fee-amount-scope-row">
        <div className="form-field">
          <label htmlFor="parent-activities-year">Academic year</label>
          <select id="parent-activities-year" value={academicYearId} onChange={(e) => setAcademicYearId(e.target.value)}>
            <option value="" disabled>Select year</option>
            {academicYears.map((y) => (
              <option key={y.id} value={y.id}>{y.name}{y.isCurrent ? ' (current)' : ''}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="parent-activities-term">Term</label>
          <select id="parent-activities-term" value={termId} onChange={(e) => setTermId(e.target.value)} disabled={!academicYearId}>
            <option value="" disabled>Select term</option>
            {terms.map((t) => (
              <option key={t.id} value={t.id}>{t.name}{t.isCurrent ? ' (current)' : ''}</option>
            ))}
          </select>
        </div>
      </div>

      {!enabled ? (
        <p className="cell-muted">Select a term to view daily activities.</p>
      ) : isLoading ? (
        <p>Loading…</p>
      ) : days.length === 0 ? (
        <p className="cell-muted">No activities have been recorded for this term yet.</p>
      ) : (
        days.map((day) => (
          <PageCard key={day.date}>
            <PageCard.Header>
              <h4>{formatDate(day.date)}</h4>
            </PageCard.Header>
            <PageCard.Body flush>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Domain</th>
                      <th>Activity</th>
                      <th>Rating</th>
                      <th>Note</th>
                    </tr>
                  </thead>
                  <tbody>
                    {day.entries.map((entry) => (
                      <tr key={entry.activityId}>
                        <td className="cell-muted">{entry.domain}</td>
                        <td>{entry.activityName}</td>
                        <td>{RATING_LABELS[entry.rating] || entry.rating}</td>
                        <td className="cell-muted">{entry.note || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </PageCard.Body>
          </PageCard>
        ))
      )}
    </div>
  );
}
