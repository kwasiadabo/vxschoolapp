import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Modal } from '../../components/Modal';
import { fetchStockMovements } from './api';
import { generateStockMovementPdf } from './stockMovementPdf';
import { loadImageAsDataUrl } from '../financials/billPdf';
import { formatDateTime } from '../../lib/formatDate';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { apiBaseURL } from '../../lib/apiClient';
import { getErrorMessage } from '../../lib/errorMessage';

const TYPE_LABELS = { RESTOCK: 'Restock', ISSUE: 'Issued' };

// Same print mechanism as financials/BillingWorkspace.jsx's bill-preview
// modal — reveals .report-print-area inside the modal via the shared
// "printing-document" body class, hiding the toolbar/modal chrome.
function printReport() {
  document.body.classList.add('printing-document');
  window.print();
}

// `item` is the InventoryItem row whose history is being viewed, or null when
// closed — mirrors financials/RevisionHistoryModal.jsx's read-only ledger
// view, with print/export added the same way BillingWorkspace's bill preview
// modal has it.
export function StockMovementHistoryModal({ item, onClose }) {
  const { user } = useAuth();
  const toast = useToast();
  const [exporting, setExporting] = useState(false);

  const { data: movements = [], isLoading } = useQuery({
    queryKey: ['inventory-stock-movements', item?.id],
    queryFn: () => fetchStockMovements(item.id),
    enabled: !!item,
  });

  useEffect(() => {
    const clearPrintClass = () => document.body.classList.remove('printing-document');
    window.addEventListener('afterprint', clearPrintClass);
    return () => window.removeEventListener('afterprint', clearPrintClass);
  }, []);

  const logoUrl = user?.schoolLogoUrl ? `${apiBaseURL}${user.schoolLogoUrl}` : null;

  const handleDownload = async () => {
    setExporting(true);
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      generateStockMovementPdf({
        item, movements, schoolName: user?.schoolName, logoDataUrl,
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate PDF.'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <Modal open={!!item} onClose={onClose} title={item ? `Stock history — ${item.name}` : 'Stock history'} wide>
      {isLoading ? (
        <p className="cell-muted">Loading history…</p>
      ) : (
        <>
          <div className="report-preview-toolbar">
            <p className="cell-muted">{movements.length} movement{movements.length === 1 ? '' : 's'}</p>
            <div className="row-actions">
              <button type="button" onClick={printReport} disabled={movements.length === 0}>Print</button>
              <button type="button" onClick={handleDownload} disabled={exporting || movements.length === 0}>
                {exporting ? 'Preparing PDF…' : 'Download PDF'}
              </button>
            </div>
          </div>
          <div className="report-print-area">
            <div className="report-document">
              <div className="report-document-header">
                {logoUrl && <img src={logoUrl} alt="" className="report-document-logo" />}
                <div>
                  <p className="report-document-school">{user?.schoolName || 'School'}</p>
                  <h3 className="report-document-title">Stock History — {item?.name}</h3>
                  {item && <p className="report-document-scope">Currently {item.currentStockQty} {item.unit} in store</p>}
                </div>
              </div>

              {movements.length === 0 ? (
                <p className="cell-muted">No stock movements recorded for this item yet.</p>
              ) : (
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Date</th><th>Type</th><th>Quantity</th><th>Balance after</th><th>By</th><th>Detail</th>
                      </tr>
                    </thead>
                    <tbody>
                      {movements.map((m) => (
                        <tr key={m.id}>
                          <td className="cell-muted">{formatDateTime(m.createdAt)}</td>
                          <td>
                            <span className={`badge ${m.type === 'RESTOCK' ? 'badge-status-active' : 'badge-status-withdrawn'}`}>
                              {TYPE_LABELS[m.type] || m.type}
                            </span>
                          </td>
                          <td>{m.type === 'ISSUE' ? '-' : '+'}{m.quantity} {item.unit}</td>
                          <td>{m.balanceAfter} {item.unit}</td>
                          <td className="cell-muted">{m.performedBy?.fullName || '—'}</td>
                          <td className="cell-muted">{m.note || m.InventoryRequest?.purpose || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="report-document-footer">
                <span>Generated {formatDateTime(new Date())}</span>
                <span>{movements.length} movement{movements.length === 1 ? '' : 's'}</span>
              </div>
            </div>
          </div>
        </>
      )}
    </Modal>
  );
}
