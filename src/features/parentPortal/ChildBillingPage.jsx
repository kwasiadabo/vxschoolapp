import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { fetchChildren, fetchChildFinancialStatement } from './api';
import { StudentStatementReportDocument } from '../financials/StudentStatementReportDocument';
import { generateStudentStatementPdf } from '../financials/reportPdf';
import { loadImageAsDataUrl } from '../financials/billPdf';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { DatePicker } from '../../components/DatePicker';
import { ChevronIcon, LedgerIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];
const today = () => new Date().toISOString().slice(0, 10);
const startOfYear = () => `${new Date().getFullYear()}-01-01`;

function printReport() {
  document.body.classList.add('printing-document');
  window.print();
}

export function ChildBillingPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { studentId } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const [exporting, setExporting] = useState(false);
  const [range, setRange] = useState({ from: startOfYear(), to: today() });

  const { data: children = EMPTY_ARRAY } = useQuery({ queryKey: ['parent-children'], queryFn: fetchChildren });
  const child = children.find((c) => c.id === studentId);

  const { data, isLoading } = useQuery({
    queryKey: ['parent-child-financial-statement', studentId, range.from, range.to],
    queryFn: () => fetchChildFinancialStatement(studentId, range),
    enabled: !!studentId && !!range.from && !!range.to,
  });

  const logoUrl = user?.schoolLogoUrl || null;

  useEffect(() => {
    const clearPrintClass = () => document.body.classList.remove('printing-document');
    window.addEventListener('afterprint', clearPrintClass);
    return () => window.removeEventListener('afterprint', clearPrintClass);
  }, []);

  const handleDownload = async () => {
    if (!data) return;
    setExporting(true);
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      generateStudentStatementPdf({
        student: data.student,
        bills: data.bills,
        payments: data.payments,
        openingBalancePesewas: data.openingBalancePesewas,
        closingBalancePesewas: data.closingBalancePesewas,
        schoolName: user?.schoolName,
        logoDataUrl,
        from: range.from,
        to: range.to,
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
        <span className="page-header-icon" aria-hidden="true"><LedgerIcon /></span>
        <div className="page-header-text">
          <h2>Financial Statement — {child?.fullName || ''}</h2>
          <p className="page-subhead">
            Every bill, payment, and running balance on {child?.fullName || 'your child'}&apos;s account —
            choose a date range to narrow it down.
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
          <label htmlFor="parent-bill-from">From</label>
          <DatePicker
            id="parent-bill-from"
            value={range.from}
            onChange={(e) => setRange({ ...range, from: e.target.value })}
          />
        </div>
        <div className="form-field">
          <label htmlFor="parent-bill-to">To</label>
          <DatePicker
            id="parent-bill-to"
            value={range.to}
            onChange={(e) => setRange({ ...range, to: e.target.value })}
          />
        </div>
      </div>

      {isLoading ? (
        <p>Loading…</p>
      ) : (
        <>
          <div className="report-preview-toolbar">
            <p className="cell-muted">{range.from} – {range.to}</p>
            <div className="row-actions">
              <button type="button" onClick={printReport}>Print</button>
              <button type="button" onClick={handleDownload} disabled={exporting}>
                {exporting ? 'Preparing PDF…' : 'Download PDF'}
              </button>
            </div>
          </div>
          <div className="report-print-area">
            <StudentStatementReportDocument
              student={data?.student}
              bills={data?.bills || []}
              payments={data?.payments || []}
              openingBalancePesewas={data?.openingBalancePesewas || 0}
              closingBalancePesewas={data?.closingBalancePesewas || 0}
              schoolName={user?.schoolName}
              logoSrc={logoUrl}
              from={range.from}
              to={range.to}
            />
          </div>
        </>
      )}
    </div>
  );
}
