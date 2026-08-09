import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { fetchChildren, fetchChildIncidents } from './api';
import {
  CATEGORY_LABELS, SEVERITY_LABELS, STATUS_LABELS, ACTION_TYPE_LABELS, ACTION_STATUS_LABELS,
} from '../incidents/constants';
import { formatDate } from '../../lib/formatDate';
import { useState } from 'react';
import { ChevronIcon, IssueIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];

export function ChildIncidentsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { studentId } = useParams();

  const { data: children = EMPTY_ARRAY } = useQuery({ queryKey: ['parent-children'], queryFn: fetchChildren });
  const child = children.find((c) => c.id === studentId);

  const { data: incidents = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['parent-child-incidents', studentId],
    queryFn: () => fetchChildIncidents(studentId),
    enabled: !!studentId,
  });

  return (
    <div>
      <Link to={`/parent/children/${studentId}`} className="back-link">← Back to {child?.fullName || 'profile'}</Link>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><IssueIcon /></span>
        <div className="page-header-text">
          <h2>Incidents — {child?.fullName || ''}</h2>
          <p className="page-subhead">
            Incidents recorded involving {child?.fullName?.split(' ')[0] || 'your child'}, and any disciplinary action taken.
            These are the same records the school keeps internally — nothing here is filtered or summarized
            differently for parents.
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
      ) : incidents.length === 0 ? (
        <p className="cell-muted">No incidents have been recorded.</p>
      ) : (
        <div className="ledger-list">
          {incidents.map((incident) => (
            <div key={incident.id} className="chart-card" style={{ marginBottom: '1rem' }}>
              <div className="page-header-row">
                <h3>{CATEGORY_LABELS[incident.category] || incident.category}</h3>
                <span className={`badge badge-status-${incident.status.toLowerCase()}`}>{STATUS_LABELS[incident.status]}</span>
              </div>
              <p className="cell-muted">{formatDate(incident.incidentDate)} · Severity: {SEVERITY_LABELS[incident.severity]}</p>
              <p>{incident.description}</p>
              {incident.actionType && (
                <div className="ledger-row">
                  <span className="cell-muted">Disciplinary action</span>
                  <span>
                    {ACTION_TYPE_LABELS[incident.actionType]}
                    {incident.actionStatus && ` (${ACTION_STATUS_LABELS[incident.actionStatus]})`}
                    {incident.actionDate && ` — ${formatDate(incident.actionDate)}`}
                    {incident.actionDetails && `: ${incident.actionDetails}`}
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
