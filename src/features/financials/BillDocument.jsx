import { formatGHS } from '../../lib/formatCurrency';
import { formatDate } from '../../lib/formatDate';
import { buildDisplayItems } from './billItems';

const STATUS_LABELS = { PROVISIONAL: 'Provisional', CONFIRMED: 'Confirmed' };

export function BillDocument({
  bill, schoolName, logoSrc, levelName, className, academicYearName, termName,
}) {
  const classLabel = [levelName, className].filter(Boolean).join(' — ') || '—';
  const billAcademicYearName = bill.AcademicYear?.name || academicYearName;
  const billTermName = bill.Term?.name || termName;
  const rows = buildDisplayItems(bill);

  return (
    <div className="bill-document">
      <div className="bill-document-header">
        {logoSrc && <img src={logoSrc} alt="" className="bill-document-logo" />}
        <h3 className="bill-document-school">{schoolName || 'School'}</h3>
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

      <div className="bill-document-items">
        {rows.map((row) => (
          <div
            key={row.label}
            className={`bill-document-item-row${row.isArrears ? ' bill-document-item-row-arrears' : ''}${row.isDiscount ? ' bill-document-item-row-discount' : ''}`}
          >
            <span>{row.label}</span>
            <span>{formatGHS(row.amountPesewas)}</span>
          </div>
        ))}
      </div>

      <div className="bill-document-total">
        <span>Total</span>
        <strong>{formatGHS(bill.totalPesewas)}</strong>
      </div>
    </div>
  );
}
