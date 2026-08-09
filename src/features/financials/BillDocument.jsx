import { formatGHS } from '../../lib/formatCurrency';
import { formatDate, formatDateOrDash } from '../../lib/formatDate';
import { getOnColor, isValidHexColor } from '../../lib/colorContrast';
import { DEFAULT_BRAND_COLOR, DEFAULT_BRAND_COLOR_SECONDARY } from '../students/idCardTemplates';
import { buildDisplayItems } from './billItems';

const STATUS_LABELS = { PROVISIONAL: 'Provisional', CONFIRMED: 'Confirmed' };
const KIND_LABELS = { BANK: 'Bank accounts', MOBILE_MONEY: 'Mobile money' };
const KIND_ORDER = ['MOBILE_MONEY', 'BANK'];

function groupAccountsByKind(accounts) {
  const groups = new Map();
  (accounts || []).forEach((account) => {
    if (!groups.has(account.kind)) groups.set(account.kind, []);
    groups.get(account.kind).push(account);
  });
  return KIND_ORDER.filter((kind) => groups.has(kind)).map((kind) => ({ kind, accounts: groups.get(kind) }));
}

export function BillDocument({
  bill, schoolName, logoSrc, schoolAddress, schoolPhone, schoolEmail,
  levelName, className, academicYearName, termName, paymentAccounts, paymentInstructions,
  headteacherSignatureUrl, brandColor, brandColorSecondary,
}) {
  const classLabel = [levelName, className].filter(Boolean).join(' — ') || '—';
  const billAcademicYearName = bill.AcademicYear?.name || academicYearName;
  // bill.Term is null for a MONTHLY bill (see models/bill.js) — periodLabel
  // ("March 2026") is always populated for both cycles, so it's a better
  // fallback than the batch-level termName (which is blank in monthly mode).
  const billTermName = bill.Term?.name || bill.periodLabel || termName;
  const rows = buildDisplayItems(bill);
  const contactLine = [schoolPhone, schoolEmail].filter(Boolean).join('  ·  ');
  const accountGroups = groupAccountsByKind(paymentAccounts);

  const primary = isValidHexColor(brandColor) ? brandColor : DEFAULT_BRAND_COLOR;
  const secondary = isValidHexColor(brandColorSecondary) ? brandColorSecondary : DEFAULT_BRAND_COLOR_SECONDARY;
  const style = {
    '--bill-primary': primary,
    '--bill-secondary': secondary,
    '--bill-on-primary': getOnColor(primary),
  };

  return (
    <div className="bill-document" style={style}>
      <div className="bill-document-decor" aria-hidden="true">
        {(schoolAddress || contactLine) && (
          <div className="bill-document-decor-contact">
            {schoolAddress && <p>{schoolAddress}</p>}
            {contactLine && <p>{contactLine}</p>}
          </div>
        )}
      </div>

      <div className="bill-document-header">
        {logoSrc && <img src={logoSrc} alt="" className="bill-document-logo" />}
        <h3 className="bill-document-school">{schoolName || 'School'}</h3>
      </div>

      <p className="bill-document-title-bar">
        Invoice{billTermName ? ` — ${billTermName}` : ''}{billAcademicYearName ? ` ${billAcademicYearName}` : ''}
      </p>
      <p className="bill-document-issue-date">
        <span className="cell-muted">Issue Date</span> <strong>{formatDateOrDash(bill.confirmedAt || bill.createdAt)}</strong>
      </p>

      <div className="bill-document-meta">
        <div>
          <span className="cell-muted">Student</span>
          <strong className="bill-document-student-name">{bill.Student?.fullName || '—'}</strong>
        </div>
        <div>
          <span className="cell-muted">Student No.</span>
          <strong>{bill.Student?.studentNumber || '—'}</strong>
        </div>
        <div>
          <span className="cell-muted">Class</span>
          <strong>{classLabel}</strong>
        </div>
        <div>
          <span className="cell-muted">Status</span>
          <strong>
            {STATUS_LABELS[bill.status] || bill.status}
            {bill.confirmedAt ? ` — ${formatDate(bill.confirmedAt)}` : ''}
          </strong>
        </div>
      </div>

      <div className="bill-document-table-wrap">
        {logoSrc && <img src={logoSrc} alt="" className="bill-document-watermark" aria-hidden="true" />}
        <table className="bill-document-table">
          <thead>
            <tr><th>Item</th><th className="cell-amount">Amount (GHS)</th></tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.label}
                className={row.isArrears ? 'bill-document-row-arrears' : row.isDiscount ? 'bill-document-row-discount' : undefined}
              >
                <td>{row.label}</td>
                <td className="cell-amount">{formatGHS(row.amountPesewas)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th>Total Fees</th>
              <th className="cell-amount">{formatGHS(bill.totalPesewas)}</th>
            </tr>
          </tfoot>
        </table>
      </div>

      {bill.status === 'CONFIRMED' && (accountGroups.length > 0 || paymentInstructions || headteacherSignatureUrl) && (
        <div className="bill-document-footer">
          {accountGroups.length > 0 && (
            <div className="bill-document-payment-info">
              <p className="bill-document-payment-heading">Payment Details</p>
              <div className="bill-document-payment-groups">
                {accountGroups.map(({ kind, accounts }) => (
                  <div key={kind} className="bill-document-payment-group">
                    <p className="bill-document-payment-group-heading">{KIND_LABELS[kind] || kind}</p>
                    {accounts.map((account) => (
                      <div key={account.id} className="bill-document-payment-account-row">
                        <strong>{account.name}{account.bankName ? ` — ${account.bankName}` : ''}</strong>
                        <span>
                          {account.accountNumber}
                          {account.accountName ? ` (${account.accountName})` : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}

          {paymentInstructions && (
            <p className="bill-document-payment-instructions">{paymentInstructions}</p>
          )}

          {headteacherSignatureUrl && (
            <div className="bill-document-signature">
              <img src={headteacherSignatureUrl} alt="" className="bill-document-signature-img" />
              <span>Headteacher&apos;s Signature</span>
            </div>
          )}
        </div>
      )}

      <div className="bill-document-footer-bar" aria-hidden="true" />
    </div>
  );
}
