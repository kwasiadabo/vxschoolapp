import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { fetchChildren, fetchChildSickBayVisits, fetchChildMedicationLogs } from './api';
import { OUTCOME_LABELS } from '../health/constants';
import { formatDateTime } from '../../lib/formatDate';
import { PageCard } from '../../components/PageCard';
import { useState } from 'react';
import { ChevronIcon, HealthIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];

export function ChildHealthPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { studentId } = useParams();

  const { data: children = EMPTY_ARRAY } = useQuery({ queryKey: ['parent-children'], queryFn: fetchChildren });
  const child = children.find((c) => c.id === studentId);

  const { data: visits = EMPTY_ARRAY, isLoading: visitsLoading } = useQuery({
    queryKey: ['parent-child-sick-bay', studentId],
    queryFn: () => fetchChildSickBayVisits(studentId),
    enabled: !!studentId,
  });
  const { data: logs = EMPTY_ARRAY, isLoading: logsLoading } = useQuery({
    queryKey: ['parent-child-medication', studentId],
    queryFn: () => fetchChildMedicationLogs(studentId),
    enabled: !!studentId,
  });

  return (
    <div>
      <Link to={`/parent/children/${studentId}`} className="back-link">← Back to {child?.fullName || 'profile'}</Link>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><HealthIcon /></span>
        <div className="page-header-text">
          <h2>Health — {child?.fullName || ''}</h2>
          <p className="page-subhead">Every sick bay visit logged for {child?.fullName || 'your child'}, most recent first.</p>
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
          <h3>Sick bay visits</h3>
        </PageCard.Header>
        <PageCard.Body flush>
          {visitsLoading ? <p style={{ padding: '24px' }}>Loading…</p> : visits.length === 0 ? (
            <p className="cell-muted" style={{ padding: '24px' }}>No sick bay visits recorded.</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead><tr><th>#</th><th>Date/time</th><th>Reason</th><th>Treatment</th><th>Outcome</th></tr></thead>
                <tbody>
                  {visits.map((v, index) => (
                    <tr key={v.id}>
                      <td className="cell-muted">{index + 1}</td>
                      <td className="cell-muted">{formatDateTime(v.visitedAt)}</td>
                      <td>{v.reason}</td>
                      <td className="cell-muted">{v.treatmentGiven || '—'}</td>
                      <td><span className="fee-grid-category-badge">{OUTCOME_LABELS[v.outcome]}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </PageCard.Body>
      </PageCard>

      <PageCard>
        <PageCard.Header>
          <h3>Medication given</h3>
        </PageCard.Header>
        <PageCard.Body flush>
          {logsLoading ? <p style={{ padding: '24px' }}>Loading…</p> : logs.length === 0 ? (
            <p className="cell-muted" style={{ padding: '24px' }}>No medication has been logged.</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead><tr><th>#</th><th>Date/time</th><th>Medication</th><th>Dosage</th><th>Reason</th></tr></thead>
                <tbody>
                  {logs.map((log, index) => (
                    <tr key={log.id}>
                      <td className="cell-muted">{index + 1}</td>
                      <td className="cell-muted">{formatDateTime(log.administeredAt)}</td>
                      <td>{log.medicationName}</td>
                      <td>{log.dosage}</td>
                      <td className="cell-muted">{log.reason || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </PageCard.Body>
      </PageCard>
    </div>
  );
}
