import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { fetchParentIssues } from './api';
import { formatDate } from '../../lib/formatDate';
import { IssueIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];
const STATUS_LABELS = { OPEN: 'Open', RESOLVED: 'Resolved' };

export function ParentIssuesPage() {
  const { data: issues = EMPTY_ARRAY, isLoading } = useQuery({ queryKey: ['parent-issues'], queryFn: fetchParentIssues });

  return (
    <div>
      <div className="dashboard-hero">
        <div className="dashboard-hero-icon" aria-hidden="true">
          <IssueIcon />
        </div>
        <div className="dashboard-hero-body">
          <h2>Issues</h2>
          <p className="dashboard-subhead">
            Questions or concerns you&apos;ve raised with the school, and their replies. Open one to continue the
            conversation — your reply reaches the school right away.
          </p>
        </div>
        <div className="dashboard-hero-actions">
          <Link to="/parent/issues/new" className="parent-hero-cta">Raise an issue</Link>
        </div>
      </div>

      {isLoading ? (
        <p>Loading…</p>
      ) : issues.length === 0 ? (
        <div className="announcement-empty">
          <p>You haven't raised any issues yet.</p>
          <p className="cell-muted">Use "Raise an issue" to reach the school about a question or concern.</p>
        </div>
      ) : (
        <div className="issue-list">
          {issues.map((issue) => (
            <Link key={issue.id} to={`/parent/issues/${issue.id}`} className="issue-list-item">
              <div className="issue-list-item-main">
                <p className="issue-list-item-subject">
                  {issue.subject}
                  {issue.hasUnreadReply && <span className="issue-unread-dot" aria-label="Unread reply" />}
                </p>
                <p className="cell-muted">{issue.studentName || 'General'} · {formatDate(issue.lastMessageAt)}</p>
              </div>
              <span className={`badge badge-status-${issue.status.toLowerCase()}`}>{STATUS_LABELS[issue.status]}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
