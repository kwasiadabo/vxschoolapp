import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchStudentFullHistory } from './api';
import { generateStudentFullHistoryPdf } from './studentFullHistoryPdf';
import { loadImageAsDataUrl } from '../financials/billPdf';
import { PAYMENT_METHOD_LABELS } from '../financials/paymentMethods';
import { CATEGORY_LABELS, SEVERITY_LABELS, STATUS_LABELS as INCIDENT_STATUS_LABELS, ACTION_TYPE_LABELS } from '../incidents/constants';
import { OUTCOME_LABELS, VACCINE_LABELS } from '../health/constants';
import { printReport, useClearPrintClassAfterPrint } from '../accounting/usePrintDocument';
import { formatDate, formatDateTime } from '../../lib/formatDate';
import { formatGHS } from '../../lib/formatCurrency';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { ChevronIcon, HistoryIcon } from '../../app/AppLayout';

const TREND_LABELS = {
  IMPROVING: { label: 'Improving', className: 'badge-status-active' },
  DECLINING: { label: 'Declining', className: 'badge-status-withdrawn' },
  STABLE: { label: 'Stable', className: '' },
  INSUFFICIENT_DATA: { label: 'Not enough data', className: '' },
};

function Section({ title, children }) {
  return (
    <div className="chart-card chart-card-wide">
      <h3>{title}</h3>
      {children}
    </div>
  );
}

function classLabel(assignment) {
  if (!assignment?.Class) return null;
  return assignment.Class.Level ? `${assignment.Class.name} (${assignment.Class.Level.name})` : assignment.Class.name;
}

export function StudentFullHistoryPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { studentId } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const [exporting, setExporting] = useState(false);
  useClearPrintClassAfterPrint();

  const { data: history, isLoading } = useQuery({
    queryKey: ['student-full-history', studentId],
    queryFn: () => fetchStudentFullHistory(studentId),
  });

  const handleDownload = async () => {
    if (!history) return;
    setExporting(true);
    try {
      const logoUrl = user?.schoolLogoUrl || null;
      const [logoDataUrl, studentPhotoDataUrl] = await Promise.all([
        loadImageAsDataUrl(logoUrl),
        loadImageAsDataUrl(history.profile.photoUrl),
      ]);
      generateStudentFullHistoryPdf({
        history, schoolName: user?.schoolName, logoDataUrl, studentPhotoDataUrl,
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate PDF.'));
    } finally {
      setExporting(false);
    }
  };

  if (isLoading) return <p>Loading…</p>;
  if (!history) return <p className="cell-muted">This student's history could not be found.</p>;

  const { profile, classHistory, finance, academics, attendance, health, incidents } = history;

  return (
    <div>
      <Link to={`/admin/students/directory/${studentId}`} className="back-link">← Back to profile</Link>

      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><HistoryIcon /></span>
        <div className="page-header-text">
          <h2>{profile.fullName} · Full History</h2>
          <p className="page-subhead">
            Every record on file for this student — admission, classes, billing, academics, attendance, health, and
            incidents. Useful when a parent asks for a full picture, or before a transfer/withdrawal, rather than
            checking each module separately.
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

      <div className="report-preview-toolbar">
        <span />
        <div className="row-actions">
          <button type="button" onClick={printReport}>Print</button>
          <button type="button" onClick={handleDownload} disabled={exporting}>
            {exporting ? 'Preparing PDF…' : 'Download PDF'}
          </button>
        </div>
      </div>

      <div className="report-print-area">
        <div className="student-full-history-header">
          <span className="avatar avatar-lg">
            {profile.photoUrl ? <img src={profile.photoUrl} alt="" /> : profile.fullName.charAt(0)}
          </span>
          <div>
            <h2 className="student-full-history-name">{profile.fullName}</h2>
            <p className="cell-muted">
              {profile.studentNumber}{classLabel(profile.currentClassAssignment) ? ` · ${classLabel(profile.currentClassAssignment)}` : ''}
            </p>
          </div>
        </div>

        <div className="chart-grid">
        <Section title="Admission & class history">
          <table className="chart-data-table">
            <thead><tr><th>Academic year</th><th>Class</th></tr></thead>
            <tbody>
              {classHistory.map((c) => (
                <tr key={c.academicYearId}>
                  <td>{c.academicYearName}</td>
                  <td>{c.className || '—'}</td>
                </tr>
              ))}
              {classHistory.length === 0 && (
                <tr><td colSpan={2} className="cell-muted">No class assignment on record yet.</td></tr>
              )}
            </tbody>
          </table>
          <p className="cell-muted" style={{ marginTop: '0.75rem' }}>
            Admission fee: {profile.admissionPayment
              ? `${formatGHS(profile.admissionPayment.amountPesewas)} · ${PAYMENT_METHOD_LABELS[profile.admissionPayment.method]} · ${formatDate(profile.admissionPayment.paidDate)}`
              : 'Not yet paid'}
          </p>
        </Section>

        <Section title="Billing & payments">
          <div className="ledger-balance">
            <span>{finance.balancePesewas > 0 ? 'Balance owed' : finance.balancePesewas < 0 ? 'Credit balance' : 'Balance'}</span>
            <span className="ledger-balance-amount">{formatGHS(Math.abs(finance.balancePesewas))}</span>
          </div>
          {finance.bills.length === 0 && finance.payments.length === 0 ? (
            <p className="cell-muted">No confirmed bills or payments yet.</p>
          ) : (
            <div className="ledger-list">
              {finance.bills.map((bill) => (
                <div key={bill.id} className="ledger-row">
                  <span>{bill.Term?.name} fees</span>
                  <span className="cell-muted">{formatDate(bill.confirmedAt)}</span>
                  <span className="ledger-row-debit">{formatGHS(bill.totalPesewas)}</span>
                </div>
              ))}
              {finance.payments.map((payment) => (
                <div key={payment.id} className="ledger-row">
                  <span>Payment · {PAYMENT_METHOD_LABELS[payment.method]}{payment.reference ? ` (${payment.reference})` : ''}</span>
                  <span className="cell-muted">{formatDate(payment.paidDate)}</span>
                  <span className="ledger-row-credit">-{formatGHS(payment.amountPesewas)}</span>
                </div>
              ))}
            </div>
          )}
        </Section>

        {academics && (
          <Section title="Academics — every subject">
            {academics.subjects.length === 0 ? (
              <p className="cell-muted">No confirmed exam scores on record yet.</p>
            ) : (
              academics.subjects.map((subject) => {
                const trend = TREND_LABELS[subject.trendDirection];
                return (
                  <div key={subject.subjectId} style={{ marginBottom: '1.25rem' }}>
                    <p style={{ marginBottom: '0.4rem' }}>
                      <strong>{subject.subjectName}</strong> — average {subject.averageScore}
                      {' · '}
                      <span className={`badge ${trend.className}`}>{trend.label}</span>
                    </p>
                    <table className="chart-data-table">
                      <thead><tr><th>Term</th><th>Class</th><th>Score</th><th>Grade</th></tr></thead>
                      <tbody>
                        {subject.history.map((h) => (
                          <tr key={`${subject.subjectId}-${h.label}`}>
                            <td>{h.label}</td>
                            <td>{h.classLabel || '—'}</td>
                            <td>{h.totalScore}</td>
                            <td>{h.grade || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              })
            )}
          </Section>
        )}

        {attendance && (
          <Section title="Attendance — every term">
            <div className="report-summary-grid">
              <div className="report-stat">
                <span className="report-stat-label">Present</span>
                <span className="report-stat-value">{attendance.summary.present}</span>
              </div>
              <div className="report-stat">
                <span className="report-stat-label">Late</span>
                <span className="report-stat-value">{attendance.summary.late}</span>
              </div>
              <div className="report-stat">
                <span className="report-stat-label">Absent</span>
                <span className="report-stat-value">{attendance.summary.absent}</span>
              </div>
              <div className="report-stat">
                <span className="report-stat-label">Days recorded</span>
                <span className="report-stat-value">{attendance.summary.totalDaysRecorded}</span>
              </div>
            </div>
            <table className="chart-data-table">
              <thead><tr><th>Term</th><th>Present</th><th>Late</th><th>Absent</th></tr></thead>
              <tbody>
                {attendance.byTerm.map((t) => (
                  <tr key={t.termId}>
                    <td>{t.academicYearName} {t.termName}</td>
                    <td>{t.present}</td>
                    <td>{t.late}</td>
                    <td>{t.absent}</td>
                  </tr>
                ))}
                {attendance.byTerm.length === 0 && (
                  <tr><td colSpan={4} className="cell-muted">No attendance recorded yet.</td></tr>
                )}
              </tbody>
            </table>
          </Section>
        )}

        {health && (
          <Section title="Health">
            <p style={{ fontWeight: 600, marginBottom: '0.4rem' }}>Sick bay visits</p>
            <table className="chart-data-table">
              <thead><tr><th>Date</th><th>Reason</th><th>Outcome</th></tr></thead>
              <tbody>
                {health.sickBayVisits.map((v) => (
                  <tr key={v.id}>
                    <td>{formatDateTime(v.visitedAt)}</td>
                    <td>{v.reason}</td>
                    <td>{OUTCOME_LABELS[v.outcome] || v.outcome}</td>
                  </tr>
                ))}
                {health.sickBayVisits.length === 0 && (
                  <tr><td colSpan={3} className="cell-muted">No sick bay visits on record.</td></tr>
                )}
              </tbody>
            </table>

            <p style={{ fontWeight: 600, margin: '1rem 0 0.4rem' }}>Medication given</p>
            <table className="chart-data-table">
              <thead><tr><th>Date</th><th>Medication</th><th>Dosage</th></tr></thead>
              <tbody>
                {health.medicationLogs.map((m) => (
                  <tr key={m.id}>
                    <td>{formatDateTime(m.administeredAt)}</td>
                    <td>{m.medicationName}</td>
                    <td>{m.dosage}</td>
                  </tr>
                ))}
                {health.medicationLogs.length === 0 && (
                  <tr><td colSpan={3} className="cell-muted">No medication logged.</td></tr>
                )}
              </tbody>
            </table>

            <p style={{ fontWeight: 600, margin: '1rem 0 0.4rem' }}>Immunizations</p>
            <table className="chart-data-table">
              <thead><tr><th>Date</th><th>Vaccine</th><th>Dose</th></tr></thead>
              <tbody>
                {health.immunizations.map((i) => (
                  <tr key={i.id}>
                    <td>{formatDate(i.administeredDate)}</td>
                    <td>{VACCINE_LABELS[i.vaccine] || i.otherVaccineName || i.vaccine}</td>
                    <td>{i.doseNumber || '—'}</td>
                  </tr>
                ))}
                {health.immunizations.length === 0 && (
                  <tr><td colSpan={3} className="cell-muted">No immunizations on record.</td></tr>
                )}
              </tbody>
            </table>
          </Section>
        )}

        {incidents && (
          <Section title="Incidents">
            {incidents.length === 0 ? (
              <p className="cell-muted">No incidents on record.</p>
            ) : (
              <table className="chart-data-table">
                <thead><tr><th>Date</th><th>Category</th><th>Severity</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>
                  {incidents.map((incident) => (
                    <tr key={incident.id}>
                      <td>{formatDate(incident.incidentDate)}</td>
                      <td>{CATEGORY_LABELS[incident.category] || incident.category}</td>
                      <td><span className={`badge badge-severity-${incident.severity.toLowerCase()}`}>{SEVERITY_LABELS[incident.severity]}</span></td>
                      <td><span className={`badge badge-status-${incident.status.toLowerCase()}`}>{INCIDENT_STATUS_LABELS[incident.status]}</span></td>
                      <td>{incident.actionType ? ACTION_TYPE_LABELS[incident.actionType] : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Section>
        )}
        </div>
      </div>
    </div>
  );
}
