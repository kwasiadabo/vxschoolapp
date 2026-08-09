import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchGateLogSettings, updateGateLogSettings } from './api';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { formatHHMMTo12Hour } from '../../lib/attendanceTime';
import { PageCard } from '../../components/PageCard';
import { ChevronIcon, ClockDocIcon } from '../../app/AppLayout';

const emptyForm = { dismissalTime: '15:00' };

export function GateLogSettingsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const queryClient = useQueryClient();

  const [form, setForm] = useState(emptyForm);

  const { data, isLoading } = useQuery({ queryKey: ['gate-log-settings'], queryFn: fetchGateLogSettings });

  useEffect(() => {
    if (data) setForm(data);
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: updateGateLogSettings,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gate-log-settings'] });
      toast.success('Gate log settings saved.');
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
          <h2>Gate Log Settings</h2>
          <p className="page-subhead">
            The school-day-end time used to flag a student who was checked in but hasn&apos;t been checked out yet.
            Students authorized for self-dismissal are never flagged.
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
          <PageCard.Body style={{ maxWidth: 320 }} className="modal-form">
            <div className="form-field">
              <label htmlFor="gate-log-closing-time">Closing time</label>
              <input
                id="gate-log-closing-time"
                type="time"
                value={form.dismissalTime}
                onChange={(e) => setForm((prev) => ({ ...prev, dismissalTime: e.target.value }))}
              />
              {form.dismissalTime && (
                <span className="cell-muted">{formatHHMMTo12Hour(form.dismissalTime)}</span>
              )}
            </div>
            <p className="form-field-hint">
              A student still checked in about 30 minutes after this time triggers an in-app alert to front-desk staff
              and admins.
            </p>
          </PageCard.Body>

          <PageCard.Footer>
            <div className="modal-actions">
              <button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? 'Saving…' : 'Save gate log settings'}
              </button>
            </div>
          </PageCard.Footer>
        </form>
      </PageCard>
    </div>
  );
}
