import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchDebtors, sendDebtReminders } from './api';
import { fetchLevels, fetchClasses } from '../academic/api';
import { DebtorsReportDocument } from './DebtorsReportDocument';
import { generateDebtorsReportPdf } from './reportPdf';
import { loadImageAsDataUrl } from './billPdf';
import { Modal } from '../../components/Modal';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { formatGHS } from '../../lib/formatCurrency';
import { PageCard } from '../../components/PageCard';
import { ChevronIcon, PersonAlertIcon } from '../../app/AppLayout';

const emptyFilters = { levelId: 'all', classId: 'all', search: '' };

const DEFAULT_TEMPLATE = 'Dear Parent/Guardian, {studentName} has an outstanding balance of {balance} at {schoolName}. '
  + 'Kindly settle this at your earliest convenience.';

function printReport() {
  document.body.classList.add('printing-document');
  window.print();
}

function fillTemplate(template, { studentName, balancePesewas, schoolName }) {
  return template
    .replace(/\{studentName\}/g, studentName)
    .replace(/\{balance\}/g, formatGHS(balancePesewas))
    .replace(/\{schoolName\}/g, schoolName || 'the school');
}

export function DebtorsReportPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [filters, setFilters] = useState(emptyFilters);
  const [selectedIds, setSelectedIds] = useState([]);
  const [exporting, setExporting] = useState(false);
  const [reminderModalOpen, setReminderModalOpen] = useState(false);
  const [template, setTemplate] = useState(DEFAULT_TEMPLATE);

  const { data: levels = [] } = useQuery({ queryKey: ['levels'], queryFn: fetchLevels });
  const { data: classes = [] } = useQuery({ queryKey: ['classes'], queryFn: () => fetchClasses() });

  const { data, isLoading } = useQuery({
    queryKey: ['debtors', filters.levelId, filters.classId],
    queryFn: () => fetchDebtors({
      levelId: filters.levelId !== 'all' ? filters.levelId : undefined,
      classId: filters.classId !== 'all' ? filters.classId : undefined,
    }),
  });
  const debtors = useMemo(() => data?.debtors || [], [data]);

  const filteredDebtors = useMemo(() => {
    const query = filters.search.trim().toLowerCase();
    if (!query) return debtors;
    return debtors.filter((d) => (
      d.student.fullName.toLowerCase().includes(query)
      || d.student.studentNumber.toLowerCase().includes(query)
    ));
  }, [debtors, filters.search]);

  // Default to "all currently-listed debtors selected" whenever the filtered
  // list changes (level/class/search), so the reminder button is a true
  // one-click action; staff can still opt specific rows out below.
  useEffect(() => {
    setSelectedIds(filteredDebtors.map((d) => d.student.id));
  }, [filteredDebtors]);

  const classFilterOptions = filters.levelId === 'all' ? classes : classes.filter((c) => c.levelId === filters.levelId);
  const selectedLevel = levels.find((l) => l.id === filters.levelId);
  const selectedClass = classes.find((c) => c.id === filters.classId);
  const scopeLabel = selectedClass?.name || selectedLevel?.name || 'All classes';

  const allSelected = filteredDebtors.length > 0 && filteredDebtors.every((d) => selectedIds.includes(d.student.id));
  const toggleSelectAll = () => setSelectedIds(allSelected ? [] : filteredDebtors.map((d) => d.student.id));
  const toggleOne = (studentId) => setSelectedIds((prev) => (
    prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId]
  ));

  const logoUrl = user?.schoolLogoUrl || null;

  const handleDownload = async () => {
    setExporting(true);
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      generateDebtorsReportPdf({
        debtors: filteredDebtors,
        totalOutstandingPesewas: filteredDebtors.reduce((sum, d) => sum + d.balancePesewas, 0),
        schoolName: user?.schoolName,
        logoDataUrl,
        scopeLabel,
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate PDF.'));
    } finally {
      setExporting(false);
    }
  };

  const remindMutation = useMutation({
    mutationFn: sendDebtReminders,
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['debtors'] });
      setReminderModalOpen(false);
      const { sms, email } = result.summary;
      toast.success(
        `Sent: ${sms.sent} SMS, ${email.sent} email${email.sent === 1 ? '' : 's'}`
        + (result.summary.skippedNoContact > 0 ? ` · ${result.summary.skippedNoContact} skipped, no contact info` : ''),
      );
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to send reminders.'));
    },
  });

  const selectedDebtors = filteredDebtors.filter((d) => selectedIds.includes(d.student.id));
  const previewDebtor = selectedDebtors[0];
  const previewText = previewDebtor
    ? fillTemplate(template, {
      studentName: previewDebtor.student.fullName, balancePesewas: previewDebtor.balancePesewas, schoolName: user?.schoolName,
    })
    : '';

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><PersonAlertIcon /></span>
        <div className="page-header-text">
          <h2 className="report-page-title">Debtors Report</h2>
          <p className="page-subhead">
            Every student with an outstanding balance, with a one-click way to remind their parents. Select one or more
            students and send an SMS and email reminder with their balance, using a customizable message.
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
          <label htmlFor="debtors-search">Search</label>
          <input
            id="debtors-search"
            className="filter-search"
            placeholder="Search by name or student #"
            value={filters.search}
            onChange={(e) => setFilters({ ...filters, search: e.target.value })}
          />
        </div>
        <div className="form-field">
          <label htmlFor="debtors-level">Level</label>
          <select
            id="debtors-level"
            value={filters.levelId}
            onChange={(e) => setFilters({ ...filters, levelId: e.target.value, classId: 'all' })}
          >
            <option value="all">All levels</option>
            {levels.map((level) => (
              <option key={level.id} value={level.id}>{level.name}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="debtors-class">Class</label>
          <select
            id="debtors-class"
            value={filters.classId}
            onChange={(e) => setFilters({ ...filters, classId: e.target.value })}
          >
            <option value="all">All classes</option>
            {classFilterOptions.map((klass) => (
              <option key={klass.id} value={klass.id}>{klass.name}</option>
            ))}
          </select>
        </div>
      </div>

      {isLoading ? (
        <p>Loading…</p>
      ) : (
        <>
          <PageCard>
            <PageCard.Header>
              <div className="report-preview-toolbar">
                <p className="cell-muted">{scopeLabel} — {filteredDebtors.length} debtor{filteredDebtors.length === 1 ? '' : 's'}</p>
                <div className="row-actions">
                  <button type="button" onClick={printReport}>Print</button>
                  <button type="button" onClick={handleDownload} disabled={exporting}>
                    {exporting ? 'Preparing PDF…' : 'Download PDF'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setReminderModalOpen(true)}
                    disabled={selectedIds.length === 0}
                  >
                    Send debt reminders ({selectedIds.length})
                  </button>
                </div>
              </div>
            </PageCard.Header>

            <PageCard.Body flush>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th><input type="checkbox" checked={allSelected} onChange={toggleSelectAll} disabled={filteredDebtors.length === 0} /></th>
                      <th>Student</th>
                      <th>Class</th>
                      <th>Emergency contact (SMS)</th>
                      <th>Parent email</th>
                      <th className="cell-amount">Billed</th>
                      <th className="cell-amount">Paid</th>
                      <th className="cell-amount">Balance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredDebtors.map((d, index) => (
                      <tr key={d.student.id}>
                        <td className="cell-muted">{index + 1}</td>
                        <td>
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(d.student.id)}
                            onChange={() => toggleOne(d.student.id)}
                          />
                        </td>
                        <td>
                          {d.student.fullName}{' '}
                          <span className="cell-muted">({d.student.studentNumber})</span>
                        </td>
                        <td>{d.classInfo ? [d.classInfo.levelName, d.classInfo.className].filter(Boolean).join(' — ') : '—'}</td>
                        <td className="cell-muted">
                          {d.student.emergencyContactName} · {d.student.emergencyContactPhone}
                        </td>
                        <td className="cell-muted">
                          {[...new Set(d.parents.map((p) => p.email).filter(Boolean))].join(', ') || '—'}
                        </td>
                        <td className="cell-amount cell-muted">{formatGHS(d.billedPesewas)}</td>
                        <td className="cell-amount cell-muted">{formatGHS(d.paidPesewas)}</td>
                        <td className="cell-amount">{formatGHS(d.balancePesewas)}</td>
                      </tr>
                    ))}
                    {filteredDebtors.length === 0 && (
                      <tr>
                        <td colSpan={9} className="cell-muted">No outstanding balances for this scope.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </PageCard.Body>
          </PageCard>

          <div className="report-print-area">
            <DebtorsReportDocument
              debtors={filteredDebtors}
              totalOutstandingPesewas={filteredDebtors.reduce((sum, d) => sum + d.balancePesewas, 0)}
              schoolName={user?.schoolName}
              logoSrc={logoUrl}
              scopeLabel={scopeLabel}
            />
          </div>
        </>
      )}

      <Modal open={reminderModalOpen} onClose={() => setReminderModalOpen(false)} title="Send debt reminders" wide>
        <div className="modal-form">
          <p>
            This will send an SMS to each student&apos;s emergency contact and an email to their parent(s), for{' '}
            <strong>{selectedIds.length}</strong> student{selectedIds.length === 1 ? '' : 's'}.
            Each message is personalized with that student&apos;s own balance — an emergency contact or parent shared by
            more than one selected student receives one reminder per child.
          </p>
          <div className="form-field">
            <label htmlFor="reminder-template">Message template</label>
            <textarea
              id="reminder-template"
              rows={4}
              value={template}
              onChange={(e) => setTemplate(e.target.value)}
            />
            <p className="form-field-hint">
              Placeholders: <code>{'{studentName}'}</code>, <code>{'{balance}'}</code>, <code>{'{schoolName}'}</code>
            </p>
          </div>
          {previewDebtor && (
            <div className="form-field">
              <label>Preview (first selected student)</label>
              <p className="cell-muted" style={{ whiteSpace: 'pre-wrap' }}>{previewText}</p>
            </div>
          )}
          <div className="modal-actions">
            <button type="button" onClick={() => setReminderModalOpen(false)} disabled={remindMutation.isPending}>
              Cancel
            </button>
            <button
              type="button"
              onClick={() => remindMutation.mutate({ studentIds: selectedIds, messageTemplate: template })}
              disabled={remindMutation.isPending || selectedIds.length === 0}
            >
              {remindMutation.isPending ? 'Sending…' : `Send to ${selectedIds.length}`}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
