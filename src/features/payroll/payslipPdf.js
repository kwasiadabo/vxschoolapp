import { generateAccountingReportPdf, formatAmount } from '../accounting/reportPdf';

export function parseBreakdown(payslip) {
  try {
    return JSON.parse(payslip.breakdownJson);
  } catch {
    return null;
  }
}

// Shared by the admin payroll register (PayrollRunsPage) and the
// self-service "My Payslips" page — one payslip's earnings/deductions
// breakdown as a downloadable PDF, matching the layout of the payslip
// emailed automatically when a payroll run is paid (utils/payslipPdf.js on
// the backend renders the same breakdown server-side for that email).
export function downloadPayslipPdf({
  schoolName, logoDataUrl, payrollRunLabel, payslip, mode = 'download',
}) {
  const breakdown = parseBreakdown(payslip);
  const rows = [];
  if (breakdown) {
    rows.push(['Basic Salary', formatAmount(breakdown.basicSalaryPesewas)]);
    (breakdown.allowances || []).forEach((a) => {
      const amount = a.calcMethod === 'FIXED' ? a.amountPesewas : Math.round((breakdown.basicSalaryPesewas * Number(a.percent || 0)) / 100);
      rows.push([a.name, formatAmount(amount)]);
    });
  }
  rows.push(['Gross Pay', formatAmount(payslip.grossPesewas)]);
  rows.push(['PAYE Tax', formatAmount(-payslip.payePesewas)]);
  rows.push(['SSNIT (employee)', formatAmount(-payslip.ssnitEmployeePesewas)]);
  if (payslip.otherDeductionsPesewas) rows.push(['Other Deductions', formatAmount(-payslip.otherDeductionsPesewas)]);
  const netPayRowIndex = rows.length;
  rows.push(['Net Pay', formatAmount(payslip.netPesewas)]);

  generateAccountingReportPdf({
    title: `Payslip — ${payslip.Staff?.fullName || ''}`,
    schoolName,
    logoDataUrl,
    logoSize: 60,
    scopeLines: [payrollRunLabel],
    frame: true,
    sections: [{
      head: [['Item', 'Amount']],
      rows,
      columnStyles: { 1: { halign: 'right' } },
      // Net Pay is the one number on the slip that matters most at a glance
      // — bolder and a size up from every earnings/deduction line above it.
      didParseCell: (data) => {
        if (data.section === 'body' && data.row.index === netPayRowIndex) {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.fontSize = 11;
        }
      },
    }],
    filenameParts: ['payslip', payslip.Staff?.fullName, payrollRunLabel],
    mode,
  });
}
