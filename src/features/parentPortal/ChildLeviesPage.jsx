import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchChildren, fetchChildLevies } from './api';
import { FREQUENCY_LABELS } from '../levies/frequencyLabels';
import { formatGHS } from '../../lib/formatCurrency';
import { formatDate } from '../../lib/formatDate';
import { PageCard } from '../../components/PageCard';
import { useState } from 'react';
import { ChevronIcon, LeviesIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];

const METHOD_LABELS = {
  CASH: 'Cash', MOBILE_MONEY: 'Mobile Money', BANK_TRANSFER: 'Bank Transfer', OTHER: 'Other',
};

const STATUS_BADGE_CLASS = {
  PAID: 'badge-status-active', PARTIAL: 'badge-status-open', UNPAID: 'badge-status-withdrawn',
};

const STATUS_LABELS = { PAID: 'Paid', PARTIAL: 'Partial', UNPAID: 'Unpaid' };

function isOverdue(levy) {
  return !!levy.dueDate && levy.balancePesewas > 0 && new Date(levy.dueDate) < new Date();
}

export function ChildLeviesPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { studentId } = useParams();
  const { data: children = EMPTY_ARRAY } = useQuery({ queryKey: ['parent-children'], queryFn: fetchChildren });
  const child = children.find((c) => c.id === studentId);

  const { data: levies = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['parent-child-levies', studentId],
    queryFn: () => fetchChildLevies(studentId),
    enabled: !!studentId,
  });

  return (
    <div>
      <Link to={`/parent/children/${studentId}`} className="back-link">← Back to {child?.fullName || 'profile'}</Link>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><LeviesIcon /></span>
        <div className="page-header-text">
          <h2>Levies — {child?.fullName || ''}</h2>
          <p className="page-subhead">
            Levies applied to this student, with each levy&apos;s payment deadline and payment history. The status
            column shows Paid, Partial, or Unpaid, and a recurring levy&apos;s balance accrues again each period.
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
      ) : levies.length === 0 ? (
        <p className="cell-muted">No levies have been applied to this student yet.</p>
      ) : (
        <PageCard>
          <PageCard.Body flush>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Levy</th>
                    <th>Academic Year</th>
                    <th>Due Date</th>
                    <th className="cell-amount">Amount</th>
                    <th>Payments</th>
                    <th className="cell-amount">Balance</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {levies.map((levy) => (
                    <tr key={levy.levyId}>
                      <td>
                        <strong>{levy.name}</strong>
                        {levy.description && <div className="cell-muted">{levy.description}</div>}
                        {levy.frequency && levy.frequency !== 'ONE_TIME' && (
                          <div className="cell-muted">{FREQUENCY_LABELS[levy.frequency]} fee — balance accrues each period</div>
                        )}
                      </td>
                      <td>{levy.academicYearName || '—'}</td>
                      <td className={isOverdue(levy) ? 'cell-negative' : 'cell-muted'}>
                        {levy.dueDate ? formatDate(levy.dueDate) : '—'}
                        {isOverdue(levy) ? ' (overdue)' : ''}
                      </td>
                      <td className="cell-amount">{formatGHS(levy.owedPesewas)}</td>
                      <td>
                        {levy.payments.length === 0 ? (
                          <span className="cell-muted">No payments yet</span>
                        ) : (
                          levy.payments.map((payment) => (
                            <div key={payment.id} className="cell-muted">
                              {formatGHS(payment.amountPesewas)} — {formatDate(payment.paidDate)} ({METHOD_LABELS[payment.method] || payment.method})
                              {payment.receiptNumber ? ` · ${payment.receiptNumber}` : ''}
                            </div>
                          ))
                        )}
                      </td>
                      <td className="cell-amount">{formatGHS(levy.balancePesewas)}</td>
                      <td>
                        <span className={`badge ${STATUS_BADGE_CLASS[levy.status] || ''}`}>
                          {STATUS_LABELS[levy.status] || levy.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </PageCard.Body>
        </PageCard>
      )}
    </div>
  );
}
