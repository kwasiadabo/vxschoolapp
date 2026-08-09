import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { fetchLevies } from './api';
import { formatGHS } from '../../lib/formatCurrency';
import { formatDate } from '../../lib/formatDate';
import { PageCard } from '../../components/PageCard';
import { ChevronIcon, WalletIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];

// A cashier's daily "go collect a payment" entry point — separate from the
// Levies setup page so it isn't cluttered with the create-a-new-levy form;
// just the levies worth collecting on, with a one-click way into each one's
// collection sheet (financials/BillingPage vs ViewBillsPage's split is the
// same idea).
export function CollectLeviesPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState('ACTIVE');
  const [search, setSearch] = useState('');

  const { data: levies = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['levies'],
    queryFn: () => fetchLevies(),
  });

  const filteredLevies = useMemo(() => {
    let list = levies;
    if (statusFilter !== 'all') list = list.filter((l) => l.status === statusFilter);
    const query = search.trim().toLowerCase();
    if (query) list = list.filter((l) => l.name.toLowerCase().includes(query));
    return list;
  }, [levies, statusFilter, search]);

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><WalletIcon /></span>
        <div className="page-header-text">
          <h2>Collect Payments</h2>
          <p className="page-subhead">
            Pick a levy to record student payments against. Closed levies are shown for reference but no longer accept
            new payments. Each levy&apos;s own payment history and reversal option live on its collection page.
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
              <label htmlFor="collect-levies-search">Search</label>
              <input
                id="collect-levies-search"
                className="filter-search"
                placeholder="Search by levy name"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="collect-levies-status">Status</label>
              <select id="collect-levies-status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="ACTIVE">Active</option>
                <option value="CLOSED">Closed</option>
                <option value="all">All statuses</option>
              </select>
            </div>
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
                    <th>Name</th>
                    <th>Window</th>
                    <th>Status</th>
                    <th className="cell-amount">Expected</th>
                    <th className="cell-amount">Collected</th>
                    <th className="cell-amount">Outstanding</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLevies.map((levy, index) => (
                    <tr key={levy.id}>
                      <td className="cell-muted">{index + 1}</td>
                      <td>
                        {levy.name}
                        {levy.description && <div className="cell-muted">{levy.description}</div>}
                      </td>
                      <td className="cell-muted">
                        {levy.startDate ? formatDate(levy.startDate) : '—'} – {levy.dueDate ? formatDate(levy.dueDate) : '—'}
                      </td>
                      <td>
                        <span className={`badge ${levy.status === 'ACTIVE' ? 'badge-status-active' : 'badge-status-closed'}`}>
                          {levy.status === 'ACTIVE' ? 'Active' : 'Closed'}
                        </span>
                      </td>
                      <td className="cell-amount">{formatGHS(levy.summary.totalExpectedPesewas)}</td>
                      <td className="cell-amount">{formatGHS(levy.summary.totalCollectedPesewas)}</td>
                      <td className="cell-amount">{formatGHS(levy.summary.totalOutstandingPesewas)}</td>
                      <td>
                        <button type="button" onClick={() => navigate(`/admin/levies/${levy.id}`)}>
                          Collect
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredLevies.length === 0 && (
                    <tr>
                      <td colSpan={8} className="cell-muted">No levies match this filter.</td>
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
