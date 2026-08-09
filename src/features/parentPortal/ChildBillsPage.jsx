import { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { fetchChildren, fetchChildBills, initializeFeePayment } from './api';
import { formatGHS } from '../../lib/formatCurrency';
import { formatDate } from '../../lib/formatDate';
import { Modal } from '../../components/Modal';
import { BillDocument } from '../financials/BillDocument';
import { generateClassBillsPdf, loadImageAsDataUrl } from '../financials/billPdf';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { EyeIcon, ReceiptIcon, ChevronIcon } from '../../app/AppLayout';
import { PageCard } from '../../components/PageCard';

const EMPTY_ARRAY = [];

// Same "printing-document" body-class mechanism as BillingWorkspace's bill
// preview modal (see index.css's @media print block) — reveals the open
// modal and hides the rest of the app for the duration of the print job.
function printBill() {
  document.body.classList.add('printing-document');
  window.print();
}

export function ChildBillsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { studentId } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const [previewBill, setPreviewBill] = useState(null);
  const [exporting, setExporting] = useState(false);

  const { data: children = EMPTY_ARRAY } = useQuery({ queryKey: ['parent-children'], queryFn: fetchChildren });
  const child = children.find((c) => c.id === studentId);

  const { data: bills = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['parent-child-bills', studentId],
    queryFn: () => fetchChildBills(studentId),
    enabled: !!studentId,
  });

  const payMutation = useMutation({
    mutationFn: () => initializeFeePayment(studentId),
    onSuccess: (data) => {
      window.location.href = data.authorizationUrl;
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Could not start payment.')),
  });

  const logoUrl = user?.schoolLogoUrl || null;
  const signatureUrl = user?.schoolHeadteacherSignatureUrl || null;
  const paymentInstructions = user?.schoolPaymentInstructions || null;

  useEffect(() => {
    const clearPrintClass = () => document.body.classList.remove('printing-document');
    window.addEventListener('afterprint', clearPrintClass);
    return () => window.removeEventListener('afterprint', clearPrintClass);
  }, []);

  const handleDownload = async () => {
    if (!previewBill) return;
    setExporting(true);
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      generateClassBillsPdf({
        bills: [previewBill],
        schoolName: user?.schoolName,
        logoDataUrl,
        schoolAddress: user?.schoolAddress,
        schoolPhone: user?.schoolPhone,
        schoolEmail: user?.schoolEmail,
        brandColor: user?.schoolBrandColor,
        brandColorSecondary: user?.schoolBrandColorSecondary,
        className: child?.className,
        academicYearName: previewBill.AcademicYear?.name,
        termName: previewBill.Term?.name,
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate PDF.'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      <Link to={`/parent/children/${studentId}`} className="back-link">← Back to {child?.fullName || 'profile'}</Link>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><ReceiptIcon /></span>
        <div className="page-header-text">
          <h2>Bills — {child?.fullName || ''}</h2>
          <p className="page-subhead">
            Fee bills posted by the school, one per term. Each one lists how many items it includes and the total —
            open it to see every item that makes up that total.
          </p>
        </div>
        {child && child.balancePesewas > 0 && (
          <div className="page-header-actions">
            <button
              type="button"
              onClick={() => payMutation.mutate()}
              disabled={payMutation.isPending}
            >
              {payMutation.isPending ? 'Redirecting…' : `Pay Now — ${formatGHS(child.balancePesewas)}`}
            </button>
          </div>
        )}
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
      ) : bills.length === 0 ? (
        <p className="cell-muted">No bills have been posted for this student yet.</p>
      ) : (
        <PageCard>
          <PageCard.Body flush>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Academic Year</th>
                    <th>Term</th>
                    <th>Posted</th>
                    <th>Items</th>
                    <th className="cell-amount">Total</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {bills.map((bill, index) => (
                    <tr key={bill.id}>
                      <td className="cell-muted">{index + 1}</td>
                      <td>{bill.AcademicYear?.name || '—'}</td>
                      <td>{bill.Term?.name || '—'}</td>
                      <td className="cell-muted">{formatDate(bill.confirmedAt)}</td>
                      <td>
                        {(bill.items || []).map((item) => (
                          <div key={item.id} className="cell-muted">
                            {item.FeeType?.name || 'Arrears'} — {formatGHS(item.amountPesewas)}
                          </div>
                        ))}
                      </td>
                      <td className="cell-amount">{formatGHS(bill.totalPesewas)}</td>
                      <td className="row-actions">
                        <button
                          type="button"
                          className="row-icon-btn row-icon-btn-view"
                          onClick={() => setPreviewBill(bill)}
                          aria-label={`View bill for ${bill.Term?.name || bill.AcademicYear?.name || 'term'}`}
                          title="View / Print"
                        >
                          <EyeIcon />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </PageCard.Body>
        </PageCard>
      )}

      <Modal
        open={!!previewBill}
        onClose={() => setPreviewBill(null)}
        title={previewBill?.Term?.name ? `Bill — ${previewBill.Term.name}` : 'Bill'}
        wide
        top
      >
        {previewBill && (
          <>
            <div className="bill-preview-toolbar">
              <p className="cell-muted">
                {previewBill.AcademicYear?.name}
                {previewBill.Term?.name ? ` — ${previewBill.Term.name}` : ''}
              </p>
              <div className="row-actions">
                <button type="button" onClick={printBill}>Print</button>
                <button type="button" onClick={handleDownload} disabled={exporting}>
                  {exporting ? 'Preparing PDF…' : 'Download PDF'}
                </button>
              </div>
            </div>
            <div className="bill-preview-list">
              <BillDocument
                bill={previewBill}
                schoolName={user?.schoolName}
                logoSrc={logoUrl}
                schoolAddress={user?.schoolAddress}
                schoolPhone={user?.schoolPhone}
                schoolEmail={user?.schoolEmail}
                brandColor={user?.schoolBrandColor}
                brandColorSecondary={user?.schoolBrandColorSecondary}
                className={child?.className}
                academicYearName={previewBill.AcademicYear?.name}
                termName={previewBill.Term?.name}
                headteacherSignatureUrl={signatureUrl}
                paymentInstructions={paymentInstructions}
              />
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}
