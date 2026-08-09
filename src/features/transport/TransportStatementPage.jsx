import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchStudentTransportStatement, fetchStudentTransport } from './api';
import { fetchStudents } from '../students/api';
import { SearchableSelect } from '../../components/SearchableSelect';
import { formatDate } from '../../lib/formatDate';
import { formatGHS } from '../../lib/formatCurrency';
import { PageCard } from '../../components/PageCard';
import { ChevronIcon, LedgerIcon } from '../../app/AppLayout';
import { DatePicker } from '../../components/DatePicker';

const today = () => new Date().toISOString().slice(0, 10);
const startOfYear = () => `${new Date().getFullYear()}-01-01`;

function printReport() {
  window.print();
}

// Merges invoices + payments into one chronological debit/credit ledger with
// a running balance — same shape as financials/statementEntries.js, adapted
// to transport's own field names (dueDate/amountPesewas/periodLabel instead
// of confirmedAt/totalPesewas/Term).
function buildStatementEntries(invoices, payments, openingBalancePesewas) {
  const entries = [
    ...invoices.map((invoice) => ({
      date: invoice.dueDate,
      description: `Invoice — ${invoice.Vehicle?.name || 'Transport'} (${invoice.periodLabel})`,
      debitPesewas: invoice.amountPesewas,
      creditPesewas: 0,
    })),
    ...payments.map((payment) => ({
      date: payment.paidDate,
      description: `Payment — ${payment.receiptNumber}`,
      debitPesewas: 0,
      creditPesewas: payment.amountPesewas,
    })),
  ].sort((a, b) => new Date(a.date) - new Date(b.date));

  let runningBalancePesewas = openingBalancePesewas;
  return entries.map((entry) => {
    runningBalancePesewas += entry.debitPesewas - entry.creditPesewas;
    return { ...entry, balancePesewas: runningBalancePesewas };
  });
}

export function TransportStatementPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const [studentId, setStudentId] = useState('');
  const [range, setRange] = useState({ from: startOfYear(), to: today() });

  const { data: students = [] } = useQuery({ queryKey: ['students', 'ACTIVE'], queryFn: () => fetchStudents('ACTIVE') });
  // Only students ever subscribed to transport can have a statement to show
  // — searching the whole school here would just be full of students who
  // could never have a result.
  const { data: transportRoster = [] } = useQuery({ queryKey: ['student-transport'], queryFn: () => fetchStudentTransport() });
  const studentOptions = useMemo(() => {
    const subscribedStudentIds = new Set(transportRoster.map((r) => r.studentId));
    return students
      .filter((s) => subscribedStudentIds.has(s.id))
      .map((s) => ({ value: s.id, label: `${s.fullName} (${s.studentNumber})` }));
  }, [students, transportRoster]);

  const { data, isLoading } = useQuery({
    queryKey: ['student-transport-statement', studentId, range.from, range.to],
    queryFn: () => fetchStudentTransportStatement(studentId, { from: range.from, to: range.to }),
    enabled: !!studentId && !!range.from && !!range.to,
  });

  const entries = useMemo(
    () => (data ? buildStatementEntries(data.invoices, data.payments, data.openingBalancePesewas) : []),
    [data],
  );

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><LedgerIcon /></span>
        <div className="page-header-text">
          <h2>Transport Statement</h2>
          <p className="page-subhead">
            A student's transport invoices against payments over a date range, with a running balance. Same idea as
            the school-fees statement, just scoped to transport invoices and payments only.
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
          <div className="fee-amount-scope-row">
            <div className="form-field statement-report-student-field">
              <label htmlFor="transport-statement-student">Student</label>
              <SearchableSelect
                options={studentOptions}
                value={studentId}
                onChange={setStudentId}
                placeholder="Select a student…"
                ariaLabelledBy="transport-statement-student"
              />
            </div>
            <div className="form-field">
              <label htmlFor="transport-statement-from">From</label>
              <DatePicker
                id="transport-statement-from"
                value={range.from}
                onChange={(e) => setRange({ ...range, from: e.target.value })}
              />
            </div>
            <div className="form-field">
              <label htmlFor="transport-statement-to">To</label>
              <DatePicker
                id="transport-statement-to"
                value={range.to}
                onChange={(e) => setRange({ ...range, to: e.target.value })}
              />
            </div>
          </div>
        </PageCard.Header>

        <PageCard.Body>
          {!studentId ? (
            <p className="cell-muted">Select a student to generate their statement.</p>
          ) : isLoading ? (
            <p>Loading…</p>
          ) : (
            <>
              <div className="report-preview-toolbar">
                <p className="cell-muted">{range.from} – {range.to}</p>
                <div className="row-actions">
                  <button type="button" onClick={printReport}>Print</button>
                </div>
              </div>

              <div className="report-summary-grid">
                <div className="report-stat">
                  <span className="report-stat-label">Balance brought forward</span>
                  <span className="report-stat-value">{formatGHS(data?.openingBalancePesewas || 0)}</span>
                </div>
                <div className="report-stat">
                  <span className="report-stat-label">Invoiced this period</span>
                  <span className="report-stat-value">{formatGHS(data?.totalInvoicedPesewas || 0)}</span>
                </div>
                <div className="report-stat">
                  <span className="report-stat-label">Paid this period</span>
                  <span className="report-stat-value">{formatGHS(data?.totalPaidPesewas || 0)}</span>
                </div>
                <div className="report-stat">
                  <span className="report-stat-label">Balance carried forward</span>
                  <span className="report-stat-value">{formatGHS(data?.closingBalancePesewas || 0)}</span>
                </div>
              </div>

              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Date</th>
                      <th>Description</th>
                      <th className="cell-amount">Invoice (Dr)</th>
                      <th className="cell-amount">Payment (Cr)</th>
                      <th className="cell-amount">Balance</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td></td>
                      <td>{formatDate(range.from)}</td>
                      <td>Balance brought forward</td>
                      <td className="cell-amount">—</td>
                      <td className="cell-amount">—</td>
                      <td className="cell-amount">{formatGHS(data?.openingBalancePesewas || 0)}</td>
                    </tr>
                    {entries.map((entry, index) => (
                      <tr key={`${entry.date}-${entry.description}-${index}`}>
                        <td className="cell-muted">{index + 1}</td>
                        <td>{formatDate(entry.date)}</td>
                        <td>{entry.description}</td>
                        <td className="cell-amount">{entry.debitPesewas ? formatGHS(entry.debitPesewas) : '—'}</td>
                        <td className="cell-amount">{entry.creditPesewas ? formatGHS(entry.creditPesewas) : '—'}</td>
                        <td className="cell-amount">{formatGHS(entry.balancePesewas)}</td>
                      </tr>
                    ))}
                    {entries.length === 0 && (
                      <tr>
                        <td colSpan={6} className="cell-muted">No invoices or payments in this period.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </PageCard.Body>
      </PageCard>
    </div>
  );
}
