import { formatGHS } from '../../lib/formatCurrency';
import { formatDate } from '../../lib/formatDate';
import { buildDisplayItems } from './billItems';

const STATUS_LABELS = { PROVISIONAL: 'Provisional', CONFIRMED: 'Confirmed' };
const KIND_LABELS = { BANK: 'Bank', MOBILE_MONEY: 'Mobile money' };

export function BillDocument({
  bill, schoolName, logoSrc, schoolAddress, schoolPhone, schoolEmail,
  levelName, className, academicYearName, termName, paymentAccounts, paymentInstructions,
  headteacherSignatureUrl,
}) {
  const classLabel = [levelName, className].filter(Boolean).join(' — ') || '—';
  const billAcademicYearName = bill.AcademicYear?.name || academicYearName;
  // bill.Term is null for a MONTHLY bill (see models/bill.js) — periodLabel
  // ("March 2026") is always populated for both cycles, so it's a better
  // fallback than the batch-level termName (which is blank in monthly mode).
  const billTermName = bill.Term?.name || bill.periodLabel || termName;
  const rows = buildDisplayItems(bill);
  const contactLine = [schoolPhone, schoolEmail].filter(Boolean).join('  ·  ');

  return (
    <div className="bill-document">
      <div className="bill-document-header">
        {logoSrc && <img src={logoSrc} alt="" className="bill-document-logo" />}
        <h3 className="bill-document-school">{schoolName || 'School'}</h3>
        {schoolAddress && <p className="bill-document-brand-line">{schoolAddress}</p>}
        {contactLine && <p className="bill-document-brand-line">{contactLine}</p>}
      </div>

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
        {billAcademicYearName && (
          <div>
            <span className="cell-muted">Academic Year</span>
            <strong>{billAcademicYearName}</strong>
          </div>
        )}
        {billTermName && (
          <div>
            <span className="cell-muted">Term</span>
            <strong>{billTermName}</strong>
          </div>
        )}
        <div>
          <span className="cell-muted">Status</span>
          <strong>
            {STATUS_LABELS[bill.status] || bill.status}
            {bill.confirmedAt ? ` — ${formatDate(bill.confirmedAt)}` : ''}
          </strong>
        </div>
      </div>

      <hr className="bill-document-divider" />

      <div className="bill-document-items">
        {rows.map((row) => (
          <div
            key={row.label}
            className={`bill-document-item-row${row.isArrears ? ' bill-document-item-row-arrears' : ''}${row.isDiscount ? ' bill-document-item-row-discount' : ''}`}
          >
            <span>{row.label}</span>
            <span className="bill-document-item-dots" aria-hidden="true" />
            <span>{formatGHS(row.amountPesewas)}</span>
          </div>
        ))}
      </div>

      <div className="bill-document-total">
        <span>Total</span>
        <strong>{formatGHS(bill.totalPesewas)}</strong>
      </div>

      {bill.status === 'CONFIRMED' && (paymentAccounts?.length > 0 || paymentInstructions || headteacherSignatureUrl) && (
        <div className="bill-document-footer">
          <div className="bill-document-payment-info">
            {paymentAccounts?.length > 0 && (
              <div className="bill-document-payment-accounts">
                <span className="cell-muted">Pay to</span>
                {paymentAccounts.map((account) => (
                  <div key={account.id} className="bill-document-payment-account-row">
                    <strong>{account.name}</strong>
                    <span>
                      {[KIND_LABELS[account.kind], account.bankName].filter(Boolean).join(' — ')}
                      {' · '}
                      {account.accountNumber}
                      {account.accountName ? ` (${account.accountName})` : ''}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {paymentInstructions && (
              <p className="bill-document-payment-instructions">{paymentInstructions}</p>
            )}
          </div>

          {headteacherSignatureUrl && (
            <div className="bill-document-signature">
              <img src={headteacherSignatureUrl} alt="" className="bill-document-signature-img" />
              <span>Headteacher&apos;s Signature</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
