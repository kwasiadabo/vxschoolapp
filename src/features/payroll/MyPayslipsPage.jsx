import { useQuery } from '@tanstack/react-query';
import { fetchMyPayslips } from './api';
import { downloadPayslipPdf } from './payslipPdf';
import { loadImageAsDataUrl } from '../financials/billPdf';
import { formatGHS } from '../../lib/formatCurrency';
import { formatDate } from '../../lib/formatDate';
import { getErrorMessage } from '../../lib/errorMessage';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { PayrollIcon } from '../../app/AppLayout';
import { PageCard } from '../../components/PageCard';

const EMPTY_ARRAY = [];

// Self-service payslip history — visible to any logged-in staff member,
// whatever their role, since ownership (not role) is what decides access
// here (see payroll/service.js#getStaffForUser). A user with no linked
// Staff record simply sees an empty state, same as a parent with no linked
// children on the Parent Portal.
export function MyPayslipsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const {
    data: payslips = EMPTY_ARRAY,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['my-payslips'],
    queryFn: fetchMyPayslips,
  });

  const handleOpenPdf = async (payslip, mode) => {
    const logoUrl = user?.schoolLogoUrl || null;
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      downloadPayslipPdf({
        schoolName: user?.schoolName,
        logoDataUrl,
        payrollRunLabel: payslip.PayrollRun?.payPeriodLabel,
        payslip,
        mode,
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate payslip PDF.'));
    }
  };

  return (
    <div className="accounting-page">
      <div className="dashboard-hero">
        <div className="dashboard-hero-icon" aria-hidden="true">
          <PayrollIcon />
        </div>
        <div className="dashboard-hero-body">
          <h2>My Payslips</h2>
          <p className="dashboard-subhead">
            Your own pay history — a copy is also emailed to you automatically each
            time payroll is paid. Open any payslip to see the full breakdown of
            allowances, deductions, and statutory contributions behind the net
            amount.
          </p>
        </div>
      </div>

      <PageCard>
        <PageCard.Body flush>
          {isLoading ? (
            <p style={{ padding: '24px' }}>Loading…</p>
          ) : isError ? (
            <p className="form-error" style={{ padding: '24px' }}>
              {getErrorMessage(error, 'Failed to load your payslips.')}
            </p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Period</th>
                    <th className="cell-amount">Gross</th>
                    <th className="cell-amount">Net</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {payslips.map((payslip, index) => (
                    <tr key={payslip.id}>
                      <td className="cell-muted">{index + 1}</td>
                      <td>
                        {payslip.PayrollRun?.payPeriodLabel} (
                        {formatDate(payslip.PayrollRun?.payPeriodStart)} –{' '}
                        {formatDate(payslip.PayrollRun?.payPeriodEnd)})
                      </td>
                      <td className="cell-amount">
                        {formatGHS(payslip.grossPesewas)}
                      </td>
                      <td className="cell-amount">
                        <strong>{formatGHS(payslip.netPesewas)}</strong>
                      </td>
                      <td>
                        <div className="button-group">
                          <button
                            type="button"
                            onClick={() => handleOpenPdf(payslip, 'view')}
                          >
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenPdf(payslip, 'download')}
                          >
                            Download PDF
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {payslips.length === 0 && (
                    <tr>
                      <td colSpan={5} className="cell-muted">
                        No payslips yet — nothing has been paid to your linked staff
                        record, or your account isn&apos;t linked to one.
                      </td>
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
