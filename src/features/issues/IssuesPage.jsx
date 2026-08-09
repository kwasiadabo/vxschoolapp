import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { fetchIssues } from './api';
import { formatDate } from '../../lib/formatDate';
import { PageCard } from '../../components/PageCard';
import { ChevronIcon, IssueIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];

const STATUS_LABELS = { OPEN: 'Open', RESOLVED: 'Resolved' };

export function IssuesPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const navigate = useNavigate();
  const [status, setStatus] = useState('OPEN');

  const { data: issues = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['issues', status],
    queryFn: () => fetchIssues(status === 'ALL' ? undefined : status),
  });

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><IssueIcon /></span>
        <div className="page-header-text">
          <h2>Issues</h2>
          <p className="page-subhead">
            Concerns raised by parents through the parent portal. Switch between Open, Resolved, and All below; an
            "Awaiting reply" badge means the parent&apos;s last message hasn&apos;t been answered yet.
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
          <div className="tabs">
            <button type="button" className={`tab-button${status === 'OPEN' ? ' active' : ''}`} onClick={() => setStatus('OPEN')}>
              Open
            </button>
            <button type="button" className={`tab-button${status === 'RESOLVED' ? ' active' : ''}`} onClick={() => setStatus('RESOLVED')}>
              Resolved
            </button>
            <button type="button" className={`tab-button${status === 'ALL' ? ' active' : ''}`} onClick={() => setStatus('ALL')}>
              All
            </button>
          </div>
        </PageCard.Header>

        <PageCard.Body flush>
          {isLoading ? (
            <p style={{ padding: '24px' }}>Loading…</p>
          ) : issues.length === 0 ? (
            <p className="cell-muted" style={{ padding: '24px' }}>No issues here.</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Subject</th>
                    <th>Parent</th>
                    <th>Student</th>
                    <th>Status</th>
                    <th>Last message</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {issues.map((issue, index) => (
                    <tr key={issue.id} className="clickable-row" onClick={() => navigate(`/admin/issues/${issue.id}`)}>
                      <td className="cell-muted">{index + 1}</td>
                      <td>{issue.subject}</td>
                      <td>{issue.parentName || '—'}</td>
                      <td className="cell-muted">{issue.studentName || 'General'}</td>
                      <td><span className={`badge badge-status-${issue.status.toLowerCase()}`}>{STATUS_LABELS[issue.status]}</span></td>
                      <td className="cell-muted">
                        {formatDate(issue.lastMessageAt)}
                        {issue.lastMessageFrom === 'PARENT' && <span className="badge chip chip-amber issue-waiting-badge">Awaiting reply</span>}
                      </td>
                      <td><span className="row-actions-link">View →</span></td>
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
