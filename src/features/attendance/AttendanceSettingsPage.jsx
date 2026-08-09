import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchAttendanceSettings, updateAttendanceSettings } from './api';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { formatHHMMTo12Hour } from '../../lib/attendanceTime';
import { PageCard } from '../../components/PageCard';
import { ChevronIcon, ClockDocIcon } from '../../app/AppLayout';

const emptyForm = { reportingTime: '08:00', latenessCutoffTime: '08:15', autoAbsentCutoffTime: '10:00' };

export function AttendanceSettingsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const queryClient = useQueryClient();

  const [form, setForm] = useState(emptyForm);

  const { data, isLoading } = useQuery({ queryKey: ['attendance-settings'], queryFn: fetchAttendanceSettings });

  useEffect(() => {
    if (data) setForm(data);
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: updateAttendanceSettings,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['attendance-settings'] });
      toast.success('Attendance settings saved.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to save settings.'));
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    saveMutation.mutate(form);
  };

  if (isLoading) return <p>Loading…</p>;

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><ClockDocIcon /></span>
        <div className="page-header-text">
          <h2>Attendance Settings</h2>
          <p className="page-subhead">
            The daily windows the attendance register uses to suggest a status by the clock. A student marked at or
            before the lateness cutoff is Present, up to the auto-absent cutoff is Late, after that Absent — teachers
            can always correct the suggestion by hand.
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

      <PageCard>
        <form onSubmit={handleSubmit}>
          <PageCard.Body style={{ maxWidth: 480 }} className="modal-form">
            <div className="fee-amount-scope-row">
              <div className="form-field">
                <label htmlFor="attendance-reporting-time">Reporting time</label>
                <input
                  id="attendance-reporting-time"
                  type="time"
                  value={form.reportingTime}
                  onChange={(e) => setForm((prev) => ({ ...prev, reportingTime: e.target.value }))}
                />
                {form.reportingTime && (
                  <span className="cell-muted">{formatHHMMTo12Hour(form.reportingTime)}</span>
                )}
              </div>
              <div className="form-field">
                <label htmlFor="attendance-lateness-cutoff">Lateness cutoff</label>
                <input
                  id="attendance-lateness-cutoff"
                  type="time"
                  value={form.latenessCutoffTime}
                  onChange={(e) => setForm((prev) => ({ ...prev, latenessCutoffTime: e.target.value }))}
                />
                {form.latenessCutoffTime && (
                  <span className="cell-muted">{formatHHMMTo12Hour(form.latenessCutoffTime)}</span>
                )}
              </div>
              <div className="form-field">
                <label htmlFor="attendance-auto-absent-cutoff">Auto-absent cutoff</label>
                <input
                  id="attendance-auto-absent-cutoff"
                  type="time"
                  value={form.autoAbsentCutoffTime}
                  onChange={(e) => setForm((prev) => ({ ...prev, autoAbsentCutoffTime: e.target.value }))}
                />
                {form.autoAbsentCutoffTime && (
                  <span className="cell-muted">{formatHHMMTo12Hour(form.autoAbsentCutoffTime)}</span>
                )}
              </div>
            </div>
            <p className="form-field-hint">
              Reporting time must be at or before the lateness cutoff, which must be at or before the auto-absent
              cutoff.
            </p>
          </PageCard.Body>

          <PageCard.Footer>
            <div className="modal-actions">
              <button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? 'Saving…' : 'Save attendance settings'}
              </button>
            </div>
          </PageCard.Footer>
        </form>
      </PageCard>
    </div>
  );
}
