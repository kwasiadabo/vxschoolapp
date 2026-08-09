import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchInventoryReport, fetchInventoryItems } from './api';
import { InventoryReportDocument } from './InventoryReportDocument';
import { generateInventoryReportPdf } from './inventoryReportPdf';
import { loadImageAsDataUrl } from '../financials/billPdf';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { DatePicker } from '../../components/DatePicker';
import { ChevronIcon, FolderIcon } from '../../app/AppLayout';

const today = () => new Date().toISOString().slice(0, 10);
const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
};
const emptyRange = {
  from: daysAgo(30), to: today(), status: 'all', inventoryItemId: 'all',
};

// Same print mechanism as expenses/ExpenseReportPage.jsx and
// financials/PaymentsReportPage.jsx — reveals .report-print-area via the
// shared "printing-document" body class.
function printReport() {
  document.body.classList.add('printing-document');
  window.print();
}

export function InventoryReportPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { user } = useAuth();
  const toast = useToast();

  const [range, setRange] = useState(emptyRange);
  const [exporting, setExporting] = useState(false);

  const { data: inventoryItems = [] } = useQuery({ queryKey: ['inventory-items'], queryFn: fetchInventoryItems });

  const { data, isLoading } = useQuery({
    queryKey: ['inventory-report', range.from, range.to, range.status, range.inventoryItemId],
    queryFn: () => fetchInventoryReport({
      from: range.from,
      to: range.to,
      status: range.status !== 'all' ? range.status : undefined,
      inventoryItemId: range.inventoryItemId !== 'all' ? range.inventoryItemId : undefined,
    }),
    enabled: !!range.from && !!range.to,
  });

  useEffect(() => {
    const clearPrintClass = () => document.body.classList.remove('printing-document');
    window.addEventListener('afterprint', clearPrintClass);
    return () => window.removeEventListener('afterprint', clearPrintClass);
  }, []);

  const selectedItem = inventoryItems.find((i) => i.id === range.inventoryItemId);
  const scopeParts = [selectedItem?.name, range.status !== 'all' ? range.status : null].filter(Boolean);
  const scopeLabel = scopeParts.length ? scopeParts.join(' · ') : 'All items';

  const logoUrl = user?.schoolLogoUrl || null;

  const handleDownload = async () => {
    setExporting(true);
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      generateInventoryReportPdf({
        requests: data?.requests || [],
        totalQuantity: data?.totalQuantity || 0,
        schoolName: user?.schoolName,
        logoDataUrl,
        from: range.from,
        to: range.to,
        scopeLabel,
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate PDF.'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><FolderIcon /></span>
        <div className="page-header-text">
          <h2 className="report-page-title">Inventory Report</h2>
          <p className="page-subhead">
            Generate a printable, downloadable PDF report of inventory requests over a date range, optionally scoped to
            one item or status. Useful for reconciling what actually left the store against what was requested.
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

      <div className="fee-amount-scope-row">
        <div className="form-field">
          <label htmlFor="inventory-report-from">From</label>
          <DatePicker
            id="inventory-report-from"
            value={range.from}
            onChange={(e) => setRange({ ...range, from: e.target.value })}
          />
        </div>
        <div className="form-field">
          <label htmlFor="inventory-report-to">To</label>
          <DatePicker
            id="inventory-report-to"
            value={range.to}
            onChange={(e) => setRange({ ...range, to: e.target.value })}
          />
        </div>
        <div className="form-field">
          <label htmlFor="inventory-report-item">Item</label>
          <select
            id="inventory-report-item"
            value={range.inventoryItemId}
            onChange={(e) => setRange({ ...range, inventoryItemId: e.target.value })}
          >
            <option value="all">All items</option>
            {inventoryItems.map((item) => (
              <option key={item.id} value={item.id}>{item.name}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="inventory-report-status">Status</label>
          <select
            id="inventory-report-status"
            value={range.status}
            onChange={(e) => setRange({ ...range, status: e.target.value })}
          >
            <option value="all">All statuses</option>
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>
      </div>

      {isLoading ? (
        <p>Loading…</p>
      ) : (
        <>
          <div className="report-preview-toolbar">
            <p className="cell-muted">{range.from} – {range.to} — {scopeLabel}</p>
            <div className="row-actions">
              <button type="button" onClick={printReport}>Print</button>
              <button type="button" onClick={handleDownload} disabled={exporting}>
                {exporting ? 'Preparing PDF…' : 'Download PDF'}
              </button>
            </div>
          </div>
          <div className="report-print-area">
            <InventoryReportDocument
              requests={data?.requests || []}
              totalQuantity={data?.totalQuantity || 0}
              schoolName={user?.schoolName}
              logoSrc={logoUrl}
              from={range.from}
              to={range.to}
              scopeLabel={scopeLabel}
            />
          </div>
        </>
      )}
    </div>
  );
}
