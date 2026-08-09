import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchPayrollRuns, fetchPayrollRun, createPayrollRun, approvePayrollRun, payPayrollRun, emailPayslip,
  emailPayrollRunPayslips,
} from './api';
import { CashAccountSelect } from '../accounting/CashAccountSelect';
import { generateAccountingReportPdf, formatAmount } from '../accounting/reportPdf';
import { printReport, useClearPrintClassAfterPrint } from '../accounting/usePrintDocument';
import { downloadPayslipPdf, parseBreakdown } from './payslipPdf';
import { loadImageAsDataUrl } from '../financials/billPdf';
import { exportRowsAsCsv } from '../../lib/exportCsv';
import { formatGHS } from '../../lib/formatCurrency';
import { formatDate, formatDateTime } from '../../lib/formatDate';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { DatePicker } from '../../components/DatePicker';
import { EyeIcon, InboxDownIcon, SendIcon, PlayCircleIcon, ChevronIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];
const emptyForm = { payPeriodStart: '', payPeriodEnd: '', payPeriodLabel: '' };
const STATUS_LABELS = { DRAFT: 'Draft', APPROVED: 'Approved', PAID: 'Paid' };
const STATUS_BADGE_CLASS = { DRAFT: 'badge-status-open', APPROVED: 'badge-status-transferred', PAID: 'badge-status-active' };

// A payroll run computes one payslip per staff member with an active
// salary structure, for a chosen pay period. Draft -> Approve (recognizes
// the payroll liability in the GL) -> Pay (cash actually leaves an
// account) — mirrors the expense approve/mark-paid two-step split.
export function PayrollRunsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { user, hasRole } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [form, setForm] = useState(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const [selectedRunId, setSelectedRunId] = useState(null);
  const [cashAccountId, setCashAccountId] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  // The active (Draft/Approved) list stays hidden until the admin actually
  // asks for it via "New payroll run" — a one-way reveal, so cancelling the
  // create form (which only flips showForm) doesn't hide the list again.
  const [activeRevealed, setActiveRevealed] = useState(false);
  // Mirrors payroll/routes.js: create/approve are SCHOOL_ADMIN only (adminOnly);
  // pay and payslip emails also allow ACCOUNTANT (payRoles). HEAD_TEACHER is
  // view-only here — hide actions they'd get a 403 for instead of showing a
  // dead-end button.
  const canManageRuns = hasRole('SCHOOL_ADMIN');
  const canPay = hasRole('SCHOOL_ADMIN', 'ACCOUNTANT');

  useClearPrintClassAfterPrint();

  const { data: runs = EMPTY_ARRAY, isLoading, isError, error } = useQuery({ queryKey: ['payroll-runs'], queryFn: fetchPayrollRuns });
  // Paid runs are done and settled — tucked behind "View history" so the
  // main list stays focused on what still needs action (Draft/Approved).
  const activeRuns = runs.filter((r) => r.status !== 'PAID');
  const paidRuns = runs.filter((r) => r.status === 'PAID');
  const { data: selectedRun } = useQuery({
    queryKey: ['payroll-run', selectedRunId],
    queryFn: () => fetchPayrollRun(selectedRunId),
    enabled: !!selectedRunId,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['payroll-runs'] });
    queryClient.invalidateQueries({ queryKey: ['payroll-run', selectedRunId] });
  };

  const createMutation = useMutation({
    mutationFn: createPayrollRun,
    onSuccess: (run) => {
      invalidate();
      setShowForm(false);
      setForm(emptyForm);
      setSelectedRunId(run.id);
      toast.success('Payroll run created.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to create payroll run.')),
  });

  const approveMutation = useMutation({
    mutationFn: approvePayrollRun,
    onSuccess: () => {
      invalidate();
      toast.success('Payroll run approved.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to approve payroll run.')),
  });

  const payMutation = useMutation({
    mutationFn: ({ id, payload }) => payPayrollRun(id, payload),
    onSuccess: (result) => {
      invalidate();
      setCashAccountId('');
      const { attempted, sent, failed } = result.notifications?.email || {};
      const emailSummary = attempted
        ? ` Payslip emails: ${sent}/${attempted} sent${failed ? `, ${failed} failed` : ''}.`
        : '';
      toast.success(`Payroll run paid.${emailSummary}`);
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to pay payroll run.')),
  });

  const handleCreate = (e) => {
    e.preventDefault();
    if (!form.payPeriodStart || !form.payPeriodEnd || !form.payPeriodLabel.trim()) return;
    createMutation.mutate(form);
  };

  const handleSelectRun = (runId) => {
    setSelectedRunId(runId);
    setCashAccountId('');
  };

  const handleApprove = async (run) => {
    const ok = await confirm({
      title: 'Approve this payroll run?',
      message: `This posts a payroll liability of ${formatGHS(run.totalNetPesewas)} net to the general ledger. It cannot be un-approved.`,
      confirmLabel: 'Approve',
    });
    if (!ok) return;
    approveMutation.mutate(run.id);
  };

  const handlePay = (run) => {
    if (!cashAccountId) {
      toast.error('Choose a cash/bank account first.');
      return;
    }
    payMutation.mutate({ id: run.id, payload: { cashAccountId } });
  };

  const handleExportCsv = () => {
    if (!selectedRun) return;
    exportRowsAsCsv({
      filename: `payroll-register-${selectedRun.payPeriodLabel}`,
      columns: [
        { label: '#', accessor: (_p, index) => index + 1 },
        { label: 'Staff', accessor: (p) => p.Staff?.fullName },
        { label: 'Gross (GHS)', accessor: (p) => (p.grossPesewas / 100).toFixed(2) },
        { label: 'PAYE (GHS)', accessor: (p) => (p.payePesewas / 100).toFixed(2) },
        { label: 'SSNIT employee (GHS)', accessor: (p) => (p.ssnitEmployeePesewas / 100).toFixed(2) },
        { label: 'Other deductions (GHS)', accessor: (p) => (p.otherDeductionsPesewas / 100).toFixed(2) },
        { label: 'Net (GHS)', accessor: (p) => (p.netPesewas / 100).toFixed(2) },
      ],
      rows: selectedRun.payslips,
    });
  };

  const handleDownloadRegister = async () => {
    if (!selectedRun) return;
    const logoUrl = user?.schoolLogoUrl || null;
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      generateAccountingReportPdf({
        title: 'Payroll Register',
        schoolName: user?.schoolName,
        logoDataUrl,
        scopeLines: [selectedRun.payPeriodLabel],
        summaryStats: [
          { label: 'Total Gross', value: formatAmount(selectedRun.totalGrossPesewas) },
          { label: 'Total Net', value: formatAmount(selectedRun.totalNetPesewas) },
        ],
        sections: [{
          head: [['#', 'Staff', 'Gross', 'PAYE', 'SSNIT (employee)', 'Other', 'Net']],
          rows: selectedRun.payslips.map((p, index) => [
            index + 1, p.Staff?.fullName, formatAmount(p.grossPesewas), formatAmount(p.payePesewas),
            formatAmount(p.ssnitEmployeePesewas), formatAmount(p.otherDeductionsPesewas), formatAmount(p.netPesewas),
          ]).concat([[
            '', 'Total', formatAmount(selectedRun.totalGrossPesewas), formatAmount(selectedRun.totalPayePesewas),
            formatAmount(selectedRun.totalSsnitEmployeePesewas), formatAmount(selectedRun.totalOtherDeductionsPesewas),
            formatAmount(selectedRun.totalNetPesewas),
          ]]),
          columnStyles: {
            2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' }, 6: { halign: 'right' },
          },
        }],
        filenameParts: ['payroll-register', selectedRun.payPeriodLabel],
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate PDF.'));
    }
  };

  // Filing schedules for statutory remittance — same underlying figures as
  // the Payroll Register (each Payslip already carries payePesewas/
  // ssnitEmployeePesewas/ssnitEmployerPesewas; basic salary and taxable
  // income come from the stored breakdown), just reshaped into the layout
  // an accountant hands to SSNIT/GRA alongside the actual return.
  const statutoryReturnRows = () => (selectedRun?.payslips || []).map((p) => {
    const breakdown = parseBreakdown(p) || {};
    return {
      staffName: p.Staff?.fullName || '',
      ssnitNumber: p.Staff?.ssnitNumber || '',
      ghanaCardNumber: p.Staff?.ghanaCardNumber || '',
      basicSalaryPesewas: breakdown.basicSalaryPesewas || 0,
      taxableIncomePesewas: breakdown.taxableIncomePesewas || 0,
      payePesewas: p.payePesewas,
      ssnitEmployeePesewas: p.ssnitEmployeePesewas,
      ssnitEmployerPesewas: p.ssnitEmployerPesewas,
    };
  });

  const handleSsnitReturnPdf = async (mode = 'download') => {
    if (!selectedRun) return;
    const logoUrl = user?.schoolLogoUrl || null;
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      const rows = statutoryReturnRows();
      const totalBasic = rows.reduce((sum, r) => sum + r.basicSalaryPesewas, 0);
      const totalEmployee = rows.reduce((sum, r) => sum + r.ssnitEmployeePesewas, 0);
      const totalEmployer = rows.reduce((sum, r) => sum + r.ssnitEmployerPesewas, 0);
      generateAccountingReportPdf({
        title: 'SSNIT Contributions Return',
        schoolName: user?.schoolName,
        logoDataUrl,
        scopeLines: [selectedRun.payPeriodLabel],
        summaryStats: [
          { label: 'Total Employee (5.5%)', value: formatAmount(totalEmployee) },
          { label: 'Total Employer (13%)', value: formatAmount(totalEmployer) },
          { label: 'Total Payable to SSNIT', value: formatAmount(totalEmployee + totalEmployer) },
        ],
        sections: [{
          head: [['#', 'Staff', 'SSNIT No.', 'Basic Salary', 'Employee (5.5%)', 'Employer (13%)', 'Total']],
          rows: rows.map((r, index) => [
            index + 1, r.staffName, r.ssnitNumber || '—', formatAmount(r.basicSalaryPesewas), formatAmount(r.ssnitEmployeePesewas),
            formatAmount(r.ssnitEmployerPesewas), formatAmount(r.ssnitEmployeePesewas + r.ssnitEmployerPesewas),
          ]).concat([[
            '', 'Total', '', formatAmount(totalBasic), formatAmount(totalEmployee), formatAmount(totalEmployer),
            formatAmount(totalEmployee + totalEmployer),
          ]]),
          columnStyles: {
            3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' }, 6: { halign: 'right' },
          },
        }],
        filenameParts: ['ssnit-return', selectedRun.payPeriodLabel],
        mode,
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate SSNIT return.'));
    }
  };

  const handleExportSsnitReturnCsv = () => {
    if (!selectedRun) return;
    exportRowsAsCsv({
      filename: `ssnit-return-${selectedRun.payPeriodLabel}`,
      columns: [
        { label: '#', accessor: (_r, index) => index + 1 },
        { label: 'Staff', accessor: (r) => r.staffName },
        { label: 'SSNIT Number', accessor: (r) => r.ssnitNumber },
        { label: 'Basic Salary (GHS)', accessor: (r) => (r.basicSalaryPesewas / 100).toFixed(2) },
        { label: 'Employee 5.5% (GHS)', accessor: (r) => (r.ssnitEmployeePesewas / 100).toFixed(2) },
        { label: 'Employer 13% (GHS)', accessor: (r) => (r.ssnitEmployerPesewas / 100).toFixed(2) },
        { label: 'Total (GHS)', accessor: (r) => ((r.ssnitEmployeePesewas + r.ssnitEmployerPesewas) / 100).toFixed(2) },
      ],
      rows: statutoryReturnRows(),
    });
  };

  const handlePayeReturnPdf = async (mode = 'download') => {
    if (!selectedRun) return;
    const logoUrl = user?.schoolLogoUrl || null;
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      const rows = statutoryReturnRows();
      const totalTaxable = rows.reduce((sum, r) => sum + r.taxableIncomePesewas, 0);
      const totalPaye = rows.reduce((sum, r) => sum + r.payePesewas, 0);
      generateAccountingReportPdf({
        title: 'PAYE Tax Return',
        schoolName: user?.schoolName,
        logoDataUrl,
        scopeLines: [selectedRun.payPeriodLabel],
        summaryStats: [
          { label: 'Total Taxable Income', value: formatAmount(totalTaxable) },
          { label: 'Total PAYE Payable to GRA', value: formatAmount(totalPaye) },
        ],
        sections: [{
          head: [['#', 'Staff', 'Ghana Card No. / TIN', 'Taxable Income', 'PAYE Tax']],
          rows: rows.map((r, index) => [
            index + 1, r.staffName, r.ghanaCardNumber || '—', formatAmount(r.taxableIncomePesewas), formatAmount(r.payePesewas),
          ]).concat([['', 'Total', '', formatAmount(totalTaxable), formatAmount(totalPaye)]]),
          columnStyles: { 3: { halign: 'right' }, 4: { halign: 'right' } },
        }],
        filenameParts: ['paye-return', selectedRun.payPeriodLabel],
        mode,
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate PAYE return.'));
    }
  };

  const handleExportPayeReturnCsv = () => {
    if (!selectedRun) return;
    exportRowsAsCsv({
      filename: `paye-return-${selectedRun.payPeriodLabel}`,
      columns: [
        { label: '#', accessor: (_r, index) => index + 1 },
        { label: 'Staff', accessor: (r) => r.staffName },
        { label: 'Ghana Card Number / TIN', accessor: (r) => r.ghanaCardNumber },
        { label: 'Taxable Income (GHS)', accessor: (r) => (r.taxableIncomePesewas / 100).toFixed(2) },
        { label: 'PAYE Tax (GHS)', accessor: (r) => (r.payePesewas / 100).toFixed(2) },
      ],
      rows: statutoryReturnRows(),
    });
  };

  // Shared by both component reports below — mirrors the backend's
  // componentAmount (payroll/service.js): FIXED components carry their own
  // amount, PERCENT_OF_BASIC ones are computed off this payslip's own basic
  // salary (not the run's total), matching what was actually paid.
  const componentAmount = (component, basicSalaryPesewas) => (
    component.calcMethod === 'FIXED'
      ? component.amountPesewas
      : Math.round((basicSalaryPesewas * Number(component.percent || 0)) / 100)
  );

  // One row per deduction line item (not per staff) — a staff member with
  // two other-deduction components (e.g. a loan repayment and a uniform
  // fee) gets two rows, so each specific deduction is traceable on its own,
  // the same level of detail as the SSNIT/PAYE returns above.
  const nonStatutoryDeductionRows = () => {
    const rows = [];
    (selectedRun?.payslips || []).forEach((p) => {
      const breakdown = parseBreakdown(p) || {};
      (breakdown.otherDeductions || []).forEach((d) => {
        rows.push({
          staffName: p.Staff?.fullName || '',
          deductionName: d.name,
          amountPesewas: componentAmount(d, breakdown.basicSalaryPesewas || 0),
        });
      });
    });
    return rows;
  };

  const handleNonStatutoryDeductionsPdf = async (mode = 'download') => {
    if (!selectedRun) return;
    const logoUrl = user?.schoolLogoUrl || null;
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      const rows = nonStatutoryDeductionRows();
      const total = rows.reduce((sum, r) => sum + r.amountPesewas, 0);
      generateAccountingReportPdf({
        title: 'Non-Statutory Deductions Report',
        schoolName: user?.schoolName,
        logoDataUrl,
        scopeLines: [selectedRun.payPeriodLabel],
        summaryStats: [
          { label: 'Deduction Lines', value: String(rows.length) },
          { label: 'Total Deducted', value: formatAmount(total) },
        ],
        sections: [{
          head: [['#', 'Staff', 'Deduction', 'Amount']],
          rows: rows.map((r, index) => [index + 1, r.staffName, r.deductionName, formatAmount(r.amountPesewas)])
            .concat([['', '', 'Total', formatAmount(total)]]),
          columnStyles: { 3: { halign: 'right' } },
        }],
        filenameParts: ['non-statutory-deductions', selectedRun.payPeriodLabel],
        mode,
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate non-statutory deductions report.'));
    }
  };

  const handleExportNonStatutoryDeductionsCsv = () => {
    if (!selectedRun) return;
    exportRowsAsCsv({
      filename: `non-statutory-deductions-${selectedRun.payPeriodLabel}`,
      columns: [
        { label: '#', accessor: (_r, index) => index + 1 },
        { label: 'Staff', accessor: (r) => r.staffName },
        { label: 'Deduction', accessor: (r) => r.deductionName },
        { label: 'Amount (GHS)', accessor: (r) => (r.amountPesewas / 100).toFixed(2) },
      ],
      rows: nonStatutoryDeductionRows(),
    });
  };

  // Same shape as nonStatutoryDeductionRows, for allowances — "beneficiary"
  // here just means the staff member the allowance line belongs to, one row
  // per (staff, allowance) pair so someone getting two allowances shows up
  // as two distinct lines rather than a single blended figure.
  const allowanceBeneficiaryRows = () => {
    const rows = [];
    (selectedRun?.payslips || []).forEach((p) => {
      const breakdown = parseBreakdown(p) || {};
      (breakdown.allowances || []).forEach((a) => {
        rows.push({
          staffName: p.Staff?.fullName || '',
          allowanceName: a.name,
          amountPesewas: componentAmount(a, breakdown.basicSalaryPesewas || 0),
        });
      });
    });
    return rows;
  };

  const handleAllowancesReportPdf = async (mode = 'download') => {
    if (!selectedRun) return;
    const logoUrl = user?.schoolLogoUrl || null;
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      const rows = allowanceBeneficiaryRows();
      const total = rows.reduce((sum, r) => sum + r.amountPesewas, 0);
      generateAccountingReportPdf({
        title: 'Allowances & Beneficiaries Report',
        schoolName: user?.schoolName,
        logoDataUrl,
        scopeLines: [selectedRun.payPeriodLabel],
        summaryStats: [
          { label: 'Allowance Lines', value: String(rows.length) },
          { label: 'Total Allowances', value: formatAmount(total) },
        ],
        sections: [{
          head: [['#', 'Beneficiary', 'Allowance', 'Amount']],
          rows: rows.map((r, index) => [index + 1, r.staffName, r.allowanceName, formatAmount(r.amountPesewas)])
            .concat([['', '', 'Total', formatAmount(total)]]),
          columnStyles: { 3: { halign: 'right' } },
        }],
        filenameParts: ['allowances-beneficiaries', selectedRun.payPeriodLabel],
        mode,
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate allowances report.'));
    }
  };

  const handleExportAllowancesReportCsv = () => {
    if (!selectedRun) return;
    exportRowsAsCsv({
      filename: `allowances-beneficiaries-${selectedRun.payPeriodLabel}`,
      columns: [
        { label: '#', accessor: (_r, index) => index + 1 },
        { label: 'Beneficiary', accessor: (r) => r.staffName },
        { label: 'Allowance', accessor: (r) => r.allowanceName },
        { label: 'Amount (GHS)', accessor: (r) => (r.amountPesewas / 100).toFixed(2) },
      ],
      rows: allowanceBeneficiaryRows(),
    });
  };

  // Bank transfer instruction for this pay period — one section per bank so
  // each bank's staff/account/amount lines can be handed to that bank on
  // its own page. Staff with no bank on file land in their own "No Bank on
  // File" group rather than being silently dropped, so a missing account
  // number is something the accountant notices and fixes, not something
  // that quietly leaves someone unpaid.
  const NO_BANK_LABEL = 'No Bank on File';
  const salaryAdviceGroups = () => {
    const groups = new Map();
    (selectedRun?.payslips || []).forEach((p) => {
      const staff = p.Staff || {};
      const bankName = staff.bankName?.trim() || NO_BANK_LABEL;
      if (!groups.has(bankName)) groups.set(bankName, []);
      groups.get(bankName).push({
        staffName: staff.fullName || '',
        accountNumber: staff.bankAccountNumber || '—',
        accountName: staff.bankAccountName || staff.fullName || '',
        netPesewas: p.netPesewas,
      });
    });
    return Array.from(groups.entries()).sort(([a], [b]) => {
      if (a === NO_BANK_LABEL) return 1;
      if (b === NO_BANK_LABEL) return -1;
      return a.localeCompare(b);
    });
  };

  const handleSalaryAdvicePdf = async (mode = 'download') => {
    if (!selectedRun) return;
    const logoUrl = user?.schoolLogoUrl || null;
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      const groups = salaryAdviceGroups();
      const totalStaff = groups.reduce((sum, [, rows]) => sum + rows.length, 0);
      const grandTotal = groups.reduce((sum, [, rows]) => sum + rows.reduce((s, r) => s + r.netPesewas, 0), 0);
      generateAccountingReportPdf({
        title: 'Salary Advice',
        schoolName: user?.schoolName,
        logoDataUrl,
        scopeLines: [selectedRun.payPeriodLabel],
        summaryStats: [
          { label: 'Banks', value: String(groups.length) },
          { label: 'Staff Paid', value: String(totalStaff) },
          { label: 'Total Amount', value: formatAmount(grandTotal) },
        ],
        sections: groups.map(([bankName, rows]) => {
          const bankTotal = rows.reduce((sum, r) => sum + r.netPesewas, 0);
          return {
            heading: `${bankName} — ${rows.length} staff, ${formatAmount(bankTotal)}`,
            head: [['#', 'Staff', 'Account Number', 'Account Name', 'Net Pay']],
            rows: rows.map((r, index) => [
              index + 1, r.staffName, r.accountNumber, r.accountName, formatAmount(r.netPesewas),
            ]).concat([['', '', '', 'Subtotal', formatAmount(bankTotal)]]),
            columnStyles: { 4: { halign: 'right' } },
          };
        }),
        filenameParts: ['salary-advice', selectedRun.payPeriodLabel],
        mode,
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate salary advice.'));
    }
  };

  const handleExportSalaryAdviceCsv = () => {
    if (!selectedRun) return;
    const flatRows = salaryAdviceGroups().flatMap(([bankName, rows]) => rows.map((r) => ({ bankName, ...r })));
    exportRowsAsCsv({
      filename: `salary-advice-${selectedRun.payPeriodLabel}`,
      columns: [
        { label: '#', accessor: (_r, index) => index + 1 },
        { label: 'Bank', accessor: (r) => r.bankName },
        { label: 'Staff', accessor: (r) => r.staffName },
        { label: 'Account Number', accessor: (r) => r.accountNumber },
        { label: 'Account Name', accessor: (r) => r.accountName },
        { label: 'Net Pay (GHS)', accessor: (r) => (r.netPesewas / 100).toFixed(2) },
      ],
      rows: flatRows,
    });
  };

  const handleViewPayslip = async (payslip) => {
    const logoUrl = user?.schoolLogoUrl || null;
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      downloadPayslipPdf({
        schoolName: user?.schoolName, logoDataUrl, payrollRunLabel: selectedRun.payPeriodLabel, payslip, mode: 'view',
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate payslip PDF.'));
    }
  };

  const emailPayslipMutation = useMutation({
    mutationFn: emailPayslip,
    onSuccess: (result, payslipId) => {
      const staffName = selectedRun?.payslips.find((p) => p.id === payslipId)?.Staff?.fullName;
      if (result.email?.sent) toast.success(`Payslip emailed to ${staffName}.`);
      else toast.error(`Failed to email payslip to ${staffName}.`);
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to email payslip.')),
  });

  const emailAllMutation = useMutation({
    mutationFn: emailPayrollRunPayslips,
    onSuccess: (result) => {
      const { attempted, sent, failed } = result.email || {};
      if (!attempted) { toast.error('No staff on this run have an email address on file.'); return; }
      toast.success(`Payslip emails: ${sent}/${attempted} sent${failed ? `, ${failed} failed` : ''}.`);
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to email payslips.')),
  });

  return (
    <div className="accounting-page">
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><PlayCircleIcon /></span>
        <div>
          <h2>Payroll Runs</h2>
          <p className="page-subhead">
            One payslip per staff member with an active salary structure, for the pay period you choose. A run moves
            from Draft to Approved to Paid; approving locks in the figures before any payment is recorded against it.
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

      <div className="table-toolbar">
        <div className="table-toolbar-actions">
          <button type="button" onClick={() => setShowHistory((v) => !v)}>
            {showHistory ? 'Hide history' : 'View history'}
          </button>
          {canManageRuns ? (
            <button
              type="button"
              onClick={() => {
                setActiveRevealed(true);
                setShowForm((v) => !v);
              }}
            >
              {showForm ? 'Cancel' : 'New payroll run'}
            </button>
          ) : (
            // ACCOUNTANT/HEAD_TEACHER can't create a run, but still need a
            // way to reveal the Draft/Approved list (e.g. an accountant
            // paying an already-approved run) without the create-run button.
            <button type="button" onClick={() => setActiveRevealed((v) => !v)}>
              {activeRevealed ? 'Hide current runs' : 'View current runs'}
            </button>
          )}
        </div>
      </div>

      {showForm && (
        <form className="inline-form" onSubmit={handleCreate}>
          <div className="form-field">
            <label htmlFor="run-label">Label</label>
            <input
              id="run-label"
              placeholder="e.g. July 2026"
              value={form.payPeriodLabel}
              onChange={(e) => setForm({ ...form, payPeriodLabel: e.target.value })}
            />
          </div>
          <div className="form-field">
            <label htmlFor="run-start">Period start</label>
            <DatePicker id="run-start" value={form.payPeriodStart} onChange={(e) => setForm({ ...form, payPeriodStart: e.target.value })} />
          </div>
          <div className="form-field">
            <label htmlFor="run-end">Period end</label>
            <DatePicker id="run-end" value={form.payPeriodEnd} onChange={(e) => setForm({ ...form, payPeriodEnd: e.target.value })} />
          </div>
          <button type="submit" disabled={createMutation.isPending}>
            {createMutation.isPending ? 'Creating…' : 'Create run'}
          </button>
        </form>
      )}

      {activeRevealed && (
        isLoading ? <p>Loading…</p> : isError ? (
          <p className="form-error">{getErrorMessage(error, 'Failed to load payroll runs.')}</p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr><th>#</th><th>Period</th><th>Status</th><th className="cell-amount">Total net</th><th></th></tr>
              </thead>
              <tbody>
                {activeRuns.map((run, index) => (
                  <tr key={run.id}>
                    <td className="cell-muted">{index + 1}</td>
                    <td>{run.payPeriodLabel} ({formatDate(run.payPeriodStart)} – {formatDate(run.payPeriodEnd)})</td>
                    <td><span className={`badge ${STATUS_BADGE_CLASS[run.status]}`}>{STATUS_LABELS[run.status]}</span></td>
                    <td className="cell-amount">{formatGHS(run.totalNetPesewas)}</td>
                    <td>
                      <button
                        type="button"
                        className="row-icon-btn row-icon-btn-view"
                        onClick={() => handleSelectRun(run.id)}
                        aria-label={`View ${run.payPeriodLabel}`}
                        title="View"
                      >
                        <EyeIcon />
                      </button>
                    </td>
                  </tr>
                ))}
                {activeRuns.length === 0 && (
                  <tr><td colSpan={5} className="cell-muted">No draft or approved payroll runs — see history for paid periods.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )
      )}

      {showHistory && (
        <div className="ledger-section">
          <h4>Paid Salary Periods</h4>
          <p className="cell-muted">Payroll runs that have already been paid out, kept here for reference.</p>
          <div className="table-scroll">
            <table>
              <thead>
                <tr><th>#</th><th>Period</th><th>Paid on</th><th className="cell-amount">Total net</th><th></th></tr>
              </thead>
              <tbody>
                {paidRuns.map((run, index) => (
                  <tr key={run.id}>
                    <td className="cell-muted">{index + 1}</td>
                    <td>{run.payPeriodLabel} ({formatDate(run.payPeriodStart)} – {formatDate(run.payPeriodEnd)})</td>
                    <td>{run.paidAt ? formatDate(run.paidAt) : '—'}</td>
                    <td className="cell-amount">{formatGHS(run.totalNetPesewas)}</td>
                    <td>
                      {selectedRunId === run.id ? (
                        <button type="button" onClick={() => handleSelectRun(null)}>Hide</button>
                      ) : (
                        <button
                          type="button"
                          className="row-icon-btn row-icon-btn-view"
                          onClick={() => handleSelectRun(run.id)}
                          aria-label={`View ${run.payPeriodLabel}`}
                          title="View"
                        >
                          <EyeIcon />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {paidRuns.length === 0 && (
                  <tr><td colSpan={5} className="cell-muted">No paid payroll runs yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {selectedRun && (
        <div className="ledger-section">
          <div className="report-preview-toolbar">
            <h4>{selectedRun.payPeriodLabel} — {STATUS_LABELS[selectedRun.status]}</h4>
            <div className="row-actions">
              <button type="button" onClick={printReport}>Print</button>
              <button type="button" onClick={handleExportCsv}>Export CSV</button>
              <button type="button" onClick={handleDownloadRegister}>Download PDF</button>
              {canPay && (
                <button type="button" onClick={() => emailAllMutation.mutate(selectedRun.id)} disabled={emailAllMutation.isPending}>
                  {emailAllMutation.isPending ? 'Sending…' : 'Email All Payslips'}
                </button>
              )}
            </div>
          </div>

          <div className="report-print-area">
            <div className="table-scroll">
              <table>
                <thead>
                  <tr><th>#</th><th>Staff</th><th className="cell-amount">Gross</th><th className="cell-amount">PAYE</th><th className="cell-amount">SSNIT (employee)</th><th className="cell-amount">Other</th><th className="cell-amount">Net</th><th></th></tr>
                </thead>
                <tbody>
                  {selectedRun.payslips.map((p, index) => (
                    <tr key={p.id}>
                      <td className="cell-muted">{index + 1}</td>
                      <td>{p.Staff?.fullName}</td>
                      <td className="cell-amount">{formatGHS(p.grossPesewas)}</td>
                      <td className="cell-amount">{formatGHS(p.payePesewas)}</td>
                      <td className="cell-amount">{formatGHS(p.ssnitEmployeePesewas)}</td>
                      <td className="cell-amount">{formatGHS(p.otherDeductionsPesewas)}</td>
                      <td className="cell-amount"><strong>{formatGHS(p.netPesewas)}</strong></td>
                      <td className="row-actions">
                        <button
                          type="button"
                          className="row-icon-btn row-icon-btn-view"
                          onClick={() => handleViewPayslip(p)}
                          aria-label={`View payslip for ${p.Staff?.fullName}`}
                          title="View Payslip"
                        >
                          <EyeIcon />
                        </button>
                        {canPay && (
                          <button
                            type="button"
                            className="row-icon-btn row-icon-btn-assign"
                            onClick={() => emailPayslipMutation.mutate(p.id)}
                            disabled={emailPayslipMutation.isPending && emailPayslipMutation.variables === p.id}
                            aria-label={`Email payslip to ${p.Staff?.fullName}`}
                            title="Email Payslip"
                          >
                            <SendIcon />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  <tr className="totals-row">
                    <td></td>
                    <td>Total</td>
                    <td className="cell-amount">{formatGHS(selectedRun.totalGrossPesewas)}</td>
                    <td className="cell-amount">{formatGHS(selectedRun.totalPayePesewas)}</td>
                    <td className="cell-amount">{formatGHS(selectedRun.totalSsnitEmployeePesewas)}</td>
                    <td className="cell-amount">{formatGHS(selectedRun.totalOtherDeductionsPesewas)}</td>
                    <td className="cell-amount">{formatGHS(selectedRun.totalNetPesewas)}</td>
                    <td></td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="report-document-footer">
              <span>Generated {formatDateTime(new Date())}</span>
            </div>
          </div>

          <div className="ledger-section ledger-section-flush">
            <h4>Statutory Returns</h4>
            <p className="cell-muted">
              Filing schedules for this pay period — hand these to SSNIT and the GRA alongside the actual return.
            </p>
            <div className="document-action-row">
              <span className="document-action-label">SSNIT Return</span>
              <div className="button-group">
                <button
                  type="button"
                  className="row-icon-btn row-icon-btn-view"
                  onClick={() => handleSsnitReturnPdf('view')}
                  aria-label="View SSNIT Return"
                  title="View"
                >
                  <EyeIcon />
                </button>
                <button
                  type="button"
                  className="row-icon-btn row-icon-btn-download"
                  onClick={() => handleSsnitReturnPdf('download')}
                  aria-label="Download SSNIT Return"
                  title="Download PDF"
                >
                  <InboxDownIcon />
                </button>
                <button
                  type="button"
                  className="row-icon-btn row-icon-btn-export"
                  onClick={handleExportSsnitReturnCsv}
                  aria-label="Export SSNIT Return as CSV"
                  title="Export CSV"
                >
                  <InboxDownIcon />
                </button>
              </div>
            </div>
            <div className="document-action-row">
              <span className="document-action-label">PAYE Tax Return</span>
              <div className="button-group">
                <button
                  type="button"
                  className="row-icon-btn row-icon-btn-view"
                  onClick={() => handlePayeReturnPdf('view')}
                  aria-label="View PAYE Tax Return"
                  title="View"
                >
                  <EyeIcon />
                </button>
                <button
                  type="button"
                  className="row-icon-btn row-icon-btn-download"
                  onClick={() => handlePayeReturnPdf('download')}
                  aria-label="Download PAYE Tax Return"
                  title="Download PDF"
                >
                  <InboxDownIcon />
                </button>
                <button
                  type="button"
                  className="row-icon-btn row-icon-btn-export"
                  onClick={handleExportPayeReturnCsv}
                  aria-label="Export PAYE Tax Return as CSV"
                  title="Export CSV"
                >
                  <InboxDownIcon />
                </button>
              </div>
            </div>
          </div>

          <div className="ledger-section ledger-section-flush">
            <h4>Other Payroll Reports</h4>
            <p className="cell-muted">
              Non-statutory (other) deductions and allowances for this pay period, itemized per staff member.
            </p>
            <div className="document-action-row">
              <span className="document-action-label">Non-Statutory Deductions Report</span>
              <div className="button-group">
                <button
                  type="button"
                  className="row-icon-btn row-icon-btn-view"
                  onClick={() => handleNonStatutoryDeductionsPdf('view')}
                  aria-label="View Non-Statutory Deductions Report"
                  title="View"
                >
                  <EyeIcon />
                </button>
                <button
                  type="button"
                  className="row-icon-btn row-icon-btn-download"
                  onClick={() => handleNonStatutoryDeductionsPdf('download')}
                  aria-label="Download Non-Statutory Deductions Report"
                  title="Download PDF"
                >
                  <InboxDownIcon />
                </button>
                <button
                  type="button"
                  className="row-icon-btn row-icon-btn-export"
                  onClick={handleExportNonStatutoryDeductionsCsv}
                  aria-label="Export Non-Statutory Deductions Report as CSV"
                  title="Export CSV"
                >
                  <InboxDownIcon />
                </button>
              </div>
            </div>
            <div className="document-action-row">
              <span className="document-action-label">Allowances &amp; Beneficiaries Report</span>
              <div className="button-group">
                <button
                  type="button"
                  className="row-icon-btn row-icon-btn-view"
                  onClick={() => handleAllowancesReportPdf('view')}
                  aria-label="View Allowances & Beneficiaries Report"
                  title="View"
                >
                  <EyeIcon />
                </button>
                <button
                  type="button"
                  className="row-icon-btn row-icon-btn-download"
                  onClick={() => handleAllowancesReportPdf('download')}
                  aria-label="Download Allowances & Beneficiaries Report"
                  title="Download PDF"
                >
                  <InboxDownIcon />
                </button>
                <button
                  type="button"
                  className="row-icon-btn row-icon-btn-export"
                  onClick={handleExportAllowancesReportCsv}
                  aria-label="Export Allowances & Beneficiaries Report as CSV"
                  title="Export CSV"
                >
                  <InboxDownIcon />
                </button>
              </div>
            </div>
          </div>

          <div className="ledger-section">
            <h4>Salary Advice</h4>
            <p className="cell-muted">
              Bank transfer instruction for this pay period, grouped by bank — hand each bank its section to process
              the payments. Staff with no bank details on file are listed separately so nothing gets missed.
            </p>
            <div className="document-action-row">
              <span className="document-action-label">Salary Advice — All Banks</span>
              <div className="button-group">
                <button
                  type="button"
                  className="row-icon-btn row-icon-btn-view"
                  onClick={() => handleSalaryAdvicePdf('view')}
                  aria-label="View Salary Advice — All Banks"
                  title="View"
                >
                  <EyeIcon />
                </button>
                <button
                  type="button"
                  className="row-icon-btn row-icon-btn-download"
                  onClick={() => handleSalaryAdvicePdf('download')}
                  aria-label="Download Salary Advice — All Banks"
                  title="Download PDF"
                >
                  <InboxDownIcon />
                </button>
                <button
                  type="button"
                  className="row-icon-btn row-icon-btn-export"
                  onClick={handleExportSalaryAdviceCsv}
                  aria-label="Export Salary Advice — All Banks as CSV"
                  title="Export CSV"
                >
                  <InboxDownIcon />
                </button>
              </div>
            </div>
          </div>

          <div className="modal-actions">
            {canPay && (selectedRun.status === 'DRAFT' || selectedRun.status === 'APPROVED') && (
              <CashAccountSelect value={cashAccountId} onChange={setCashAccountId} />
            )}
            {canManageRuns && selectedRun.status === 'DRAFT' && (
              <button type="button" onClick={() => handleApprove(selectedRun)} disabled={approveMutation.isPending}>
                {approveMutation.isPending ? 'Approving…' : 'Approve run'}
              </button>
            )}
            {canPay && selectedRun.status === 'APPROVED' && (
              <button type="button" onClick={() => handlePay(selectedRun)} disabled={payMutation.isPending || !cashAccountId}>
                {payMutation.isPending ? 'Paying…' : 'Pay run'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
