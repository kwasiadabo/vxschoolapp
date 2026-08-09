import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { fetchIssue, addIssueMessage, updateIssueStatus } from './api';
import { formatDateTime } from '../../lib/formatDate';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { ChevronIcon, IssueIcon } from '../../app/AppLayout';

const STATUS_LABELS = { OPEN: 'Open', RESOLVED: 'Resolved' };

export function IssueDetailPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { id } = useParams();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [reply, setReply] = useState('');

  const { data: issue, isLoading } = useQuery({ queryKey: ['issue', id], queryFn: () => fetchIssue(id) });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['issue', id] });
    queryClient.invalidateQueries({ queryKey: ['issues'] });
  };

  const replyMutation = useMutation({
    mutationFn: (body) => addIssueMessage(id, body),
    onSuccess: () => {
      setReply('');
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to send reply.')),
  });

  const statusMutation = useMutation({
    mutationFn: (status) => updateIssueStatus(id, status),
    onSuccess: () => {
      invalidate();
      toast.success('Issue updated.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to update issue.')),
  });

  const handleSend = (e) => {
    e.preventDefault();
    if (!reply.trim()) return;
    replyMutation.mutate(reply.trim());
  };

  if (isLoading) return <p>Loading…</p>;
  if (!issue) return <p className="cell-muted">This issue could not be found.</p>;

  return (
    <div>
      <Link to="/admin/issues" className="back-link">← Back to Issues</Link>

      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><IssueIcon /></span>
        <div>
          <h2>{issue.subject}</h2>
          <p className="page-subhead">
            {issue.Parent?.fullName || 'Unknown parent'}
            {issue.Parent?.phone ? ` · ${issue.Parent.phone}` : ''}
            {issue.Student ? ` · About ${issue.Student.fullName}` : ' · General issue'}
            {' '}— reply below to continue the thread; marking it resolved hides it from the Open tab but keeps
            the full conversation on record.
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

      <div className="table-toolbar">
        <div className="table-toolbar-actions">
          <span className={`badge badge-status-${issue.status.toLowerCase()}`}>{STATUS_LABELS[issue.status]}</span>
          {issue.status === 'OPEN' ? (
            <button type="button" onClick={() => statusMutation.mutate('RESOLVED')} disabled={statusMutation.isPending}>
              Mark resolved
            </button>
          ) : (
            <button type="button" onClick={() => statusMutation.mutate('OPEN')} disabled={statusMutation.isPending}>
              Reopen
            </button>
          )}
        </div>
      </div>

      <div className="issue-thread">
        {(issue.messages || []).map((message) => (
          <div key={message.id} className={`issue-message ${message.authorRole === 'STAFF' ? 'issue-message-mine' : 'issue-message-theirs'}`}>
            <div className="issue-message-meta">
              <span className="issue-message-author">{message.authorRole === 'PARENT' ? issue.Parent?.fullName || 'Parent' : message.author?.fullName || 'School'}</span>
              <span className="issue-message-time">{formatDateTime(message.createdAt)}</span>
            </div>
            <p className="issue-message-body">{message.body}</p>
          </div>
        ))}
      </div>

      <form className="issue-reply-form" onSubmit={handleSend}>
        <textarea
          rows={3}
          placeholder="Write a reply…"
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          disabled={replyMutation.isPending}
        />
        <button type="submit" disabled={replyMutation.isPending || !reply.trim()}>
          {replyMutation.isPending ? 'Sending…' : 'Send reply'}
        </button>
      </form>
    </div>
  );
}
