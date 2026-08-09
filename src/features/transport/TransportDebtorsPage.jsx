import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchTransportDebtors, fetchVehicles } from './api';
import { formatGHS } from '../../lib/formatCurrency';
import { PageCard } from '../../components/PageCard';
import { ChevronIcon, PersonAlertIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];

function printReport() {
  window.print();
}

// Every student with an outstanding transport balance, aggregated across all
// their invoices — the counterpart to Transport Billing (which just shows
// what was billed per period, no payment reconciliation) and Transport
// Statement (a single student's full running balance over time).
export function TransportDebtorsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const [vehicleFilter, setVehicleFilter] = useState('all');
  const [search, setSearch] = useState('');

  const { data: vehicles = EMPTY_ARRAY } = useQuery({ queryKey: ['vehicles'], queryFn: fetchVehicles });

  const { data, isLoading } = useQuery({
    queryKey: ['transport-debtors', vehicleFilter],
    queryFn: () => fetchTransportDebtors({ vehicleId: vehicleFilter !== 'all' ? vehicleFilter : undefined }),
  });
  const debtors = data?.debtors || EMPTY_ARRAY;

  const filteredDebtors = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return debtors;
    return debtors.filter((d) => (
      d.student.fullName.toLowerCase().includes(query) || d.student.studentNumber.toLowerCase().includes(query)
    ));
  }, [debtors, search]);

  const totalOutstandingPesewas = filteredDebtors.reduce((sum, d) => sum + d.balancePesewas, 0);

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><PersonAlertIcon /></span>
        <div>
          <h2>Transport Debtors</h2>
          <p className="page-subhead">
            Every student with an outstanding transport balance, billed minus paid across all their invoices. Kept
            separate from the school-fees debtors report, since a student can owe on one and not the other.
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
            <div className="form-field">
              <label htmlFor="transport-debtors-search">Search</label>
              <input
                id="transport-debtors-search"
                className="filter-search"
                placeholder="Search by name or student #"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="transport-debtors-vehicle">Vehicle</label>
              <select id="transport-debtors-vehicle" value={vehicleFilter} onChange={(e) => setVehicleFilter(e.target.value)}>
                <option value="all">All vehicles</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>{v.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="page-header-actions">
            <button type="button" onClick={printReport}>Print</button>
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
                    <th>Student</th>
                    <th>Vehicle</th>
                    <th>Emergency contact</th>
                    <th className="cell-amount">Billed</th>
                    <th className="cell-amount">Paid</th>
                    <th className="cell-amount">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDebtors.map((d, index) => (
                    <tr key={d.student.id}>
                      <td className="cell-muted">{index + 1}</td>
                      <td>
                        {d.student.fullName}{' '}
                        <span className="cell-muted">({d.student.studentNumber})</span>
                      </td>
                      <td className="cell-muted">{d.vehicleName || '—'}</td>
                      <td className="cell-muted">
                        {d.student.emergencyContactName} · {d.student.emergencyContactPhone}
                      </td>
                      <td className="cell-amount cell-muted">{formatGHS(d.billedPesewas)}</td>
                      <td className="cell-amount cell-muted">{formatGHS(d.paidPesewas)}</td>
                      <td className="cell-amount">{formatGHS(d.balancePesewas)}</td>
                    </tr>
                  ))}
                  {filteredDebtors.length === 0 && (
                    <tr>
                      <td colSpan={7} className="cell-muted">No outstanding transport balances for this scope.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </PageCard.Body>

        {!isLoading && (
          <PageCard.Footer>
            <p className="cell-muted">
              {filteredDebtors.length} debtor{filteredDebtors.length === 1 ? '' : 's'} · {formatGHS(totalOutstandingPesewas)} outstanding
            </p>
          </PageCard.Footer>
        )}
      </PageCard>
    </div>
  );
}
