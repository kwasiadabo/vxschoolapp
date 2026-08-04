import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchMessageBatches } from './api';
import { formatDate } from '../../lib/formatDate';
import { HistoryIcon } from '../../app/AppLayout';
import { PageCard } from '../../components/PageCard';

const AUDIENCE_LABELS = { PARENTS: 'Parents', TEACHERS: 'Teachers' };
const SOURCE_LABELS = { COMPOSE: 'Compose', DEBT_REMINDER: 'Debt reminder' };

export function MessageHistoryPage() {
  const [audienceFilter, setAudienceFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');

  const { data: batches = [], isLoading } = useQuery({
    queryKey: ['message-batches', audienceFilter, sourceFilter],
    queryFn: () => fetchMessageBatches({
      audience: audienceFilter !== 'all' ? audienceFilter : undefined,
      source: sourceFilter !== 'all' ? sourceFilter : undefined,
    }),
  });

  return (
    <div>
      <div className="dashboard-hero">
        <div className="dashboard-hero-icon" aria-hidden="true">
          <HistoryIcon />
        </div>
        <div className="dashboard-hero-body">
          <h2>Message History</h2>
          <p className="dashboard-subhead">
            A record of every SMS/email batch sent from this school, newest first. Filter by audience or source —
            Compose is anything sent from the Compose page, Debt Reminder is the one-click reminders sent from the
            Debtors report.
          </p>
        </div>
      </div>

      <PageCard>
        <PageCard.Header>
          <div className="table-toolbar">
            <select value={audienceFilter} onChange={(e) => setAudienceFilter(e.target.value)}>
              <option value="all">All audiences</option>
              <option value="PARENTS">Parents</option>
              <option value="TEACHERS">Teachers</option>
            </select>
            <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)}>
              <option value="all">All sources</option>
              <option value="COMPOSE">Compose</option>
              <option value="DEBT_REMINDER">Debt reminder</option>
            </select>
          </div>
        </PageCard.Header>

        <PageCard.Body flush>
          {isLoading ? (
            <p style={{ padding: '24px' }}>Loading…</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Date</th>
                    <th>Audience</th>
                    <th>Source</th>
                    <th>Subject / Message</th>
                    <th>Recipients</th>
                    <th>SMS</th>
                    <th>Email</th>
                    <th>Sent by</th>
                  </tr>
                </thead>
                <tbody>
                  {batches.map((batch, index) => (
                    <tr key={batch.id}>
                      <td className="cell-muted">{index + 1}</td>
                      <td className="cell-muted">{formatDate(batch.createdAt)}</td>
                      <td>{AUDIENCE_LABELS[batch.audience] || batch.audience}</td>
                      <td><span className="badge">{SOURCE_LABELS[batch.source] || batch.source}</span></td>
                      <td>
                        {batch.subject && <strong>{batch.subject}</strong>}
                        <div className="cell-muted">{(batch.messageTemplate || '').slice(0, 80)}{(batch.messageTemplate || '').length > 80 ? '…' : ''}</div>
                      </td>
                      <td>{batch.recipientCount}</td>
                      <td>{batch.smsRequested ? `${batch.smsSent} sent / ${batch.smsFailed} failed` : '—'}</td>
                      <td>{batch.emailRequested ? `${batch.emailSent} sent / ${batch.emailFailed} failed` : '—'}</td>
                      <td className="cell-muted">{batch.sentBy?.fullName || batch.sentBy?.email || '—'}</td>
                    </tr>
                  ))}
                  {batches.length === 0 && (
                    <tr>
                      <td colSpan={9} className="cell-muted">No messages sent yet.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </PageCard.Body>
      </PageCard>
    </div>
  );
}
