import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { fetchChildren, createParentIssue } from './api';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PageCard } from '../../components/PageCard';
import { ChevronIcon, IssueIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];

export function NewIssuePage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const navigate = useNavigate();
  const toast = useToast();
  const [searchParams] = useSearchParams();

  const { data: children = EMPTY_ARRAY } = useQuery({ queryKey: ['parent-children'], queryFn: fetchChildren });

  const [studentId, setStudentId] = useState(searchParams.get('studentId') || '');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');

  const createMutation = useMutation({
    mutationFn: createParentIssue,
    onSuccess: (issue) => {
      toast.success('Your message has been sent to the school.');
      navigate(`/parent/issues/${issue.id}`);
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to send your issue.')),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!subject.trim() || !body.trim()) return;
    createMutation.mutate({ studentId: studentId || undefined, subject: subject.trim(), body: body.trim() });
  };

  return (
    <div>
      <Link to="/parent/issues" className="back-link">← Back to Issues</Link>

      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><IssueIcon /></span>
        <div className="page-header-text">
          <h2>Raise an issue</h2>
          <p className="page-subhead">
            Send a question or concern to the school. They&apos;ll reply here. Pick which child it&apos;s about, or
            leave it general — you&apos;ll find the reply on the Issues page once the school responds.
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

      <form className="page-card" onSubmit={handleSubmit}>
        <PageCard.Body className="issue-form">
          <div className="form-field">
            <label htmlFor="issue-student">About</label>
            <select id="issue-student" value={studentId} onChange={(e) => setStudentId(e.target.value)}>
              <option value="">General (not about a specific child)</option>
              {children.map((child) => (
                <option key={child.id} value={child.id}>{child.fullName}</option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="issue-subject">Subject</label>
            <input
              id="issue-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Question about pickup times"
              disabled={createMutation.isPending}
            />
          </div>
          <div className="form-field">
            <label htmlFor="issue-body">Message</label>
            <textarea
              id="issue-body"
              rows={6}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Describe your question or concern…"
              disabled={createMutation.isPending}
            />
          </div>
        </PageCard.Body>
        <PageCard.Footer>
          <button type="submit" disabled={createMutation.isPending || !subject.trim() || !body.trim()}>
            {createMutation.isPending ? 'Sending…' : 'Send to school'}
          </button>
        </PageCard.Footer>
      </form>
    </div>
  );
}
