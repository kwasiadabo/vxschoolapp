import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchSchoolSettings, updateSchoolSettings } from './api';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';

const emptyForm = { smsSenderId: '', emailUser: '', emailAppPassword: '' };

export function SchoolSettingsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [form, setForm] = useState(emptyForm);

  const { data, isLoading } = useQuery({ queryKey: ['school-settings'], queryFn: fetchSchoolSettings });

  // Only smsSenderId/emailUser are pre-filled from the server — the app
  // password is write-only (never sent back to the browser once set), so
  // that field always starts blank; `data.emailAppPasswordSet` drives the
  // "configured" status shown next to it instead.
  useEffect(() => {
    if (data) {
      setForm((prev) => ({ ...prev, smsSenderId: data.smsSenderId || '', emailUser: data.emailUser || '' }));
    }
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: updateSchoolSettings,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['school-settings'] });
      setForm((prev) => ({ ...prev, emailAppPassword: '' }));
      toast.success('Settings saved.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to save settings.'));
    },
  });

  const clearPasswordMutation = useMutation({
    mutationFn: () => updateSchoolSettings({ emailAppPassword: '' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['school-settings'] });
      toast.success('Gmail app password removed.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to remove password.'));
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    const payload = { smsSenderId: form.smsSenderId, emailUser: form.emailUser };
    if (form.emailAppPassword.trim()) payload.emailAppPassword = form.emailAppPassword.trim();
    saveMutation.mutate(payload);
  };

  if (isLoading) return <p>Loading…</p>;

  return (
    <div>
      <div className="page-header-row">
        <h2>Messaging Settings</h2>
      </div>
      <p className="dashboard-subhead">
        Your school&apos;s own SMS Sender ID and Gmail account, used whenever this school sends SMS or email
        (payment receipts, debt reminders, and Compose messages).
      </p>

      <form className="modal-form" style={{ maxWidth: 480 }} onSubmit={handleSubmit}>
        <div className="form-field">
          <label htmlFor="settings-sender-id">SMS Sender ID</label>
          <input
            id="settings-sender-id"
            value={form.smsSenderId}
            onChange={(e) => setForm({ ...form, smsSenderId: e.target.value })}
            maxLength={20}
            placeholder="e.g. YourSchool"
          />
          <p className="form-field-hint">The name shown as the sender on outgoing text messages. Up to 20 characters.</p>
        </div>

        <div className="form-field">
          <label htmlFor="settings-email-user">Gmail address</label>
          <input
            id="settings-email-user"
            type="email"
            value={form.emailUser}
            onChange={(e) => setForm({ ...form, emailUser: e.target.value })}
            placeholder="school@gmail.com"
          />
        </div>

        <div className="form-field">
          <label htmlFor="settings-email-password">Gmail App Password</label>
          <input
            id="settings-email-password"
            type="password"
            value={form.emailAppPassword}
            onChange={(e) => setForm({ ...form, emailAppPassword: e.target.value })}
            placeholder={data?.emailAppPasswordSet ? '•••••••••••••• (configured — leave blank to keep)' : 'Not configured'}
            autoComplete="new-password"
          />
          <p className="form-field-hint">
            A 16-character{' '}
            <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer">Gmail App Password</a>
            {' '}(not your regular Gmail password). Leave blank to keep the current one.
            {data?.emailAppPasswordSet && (
              <>
                {' '}
                <button
                  type="button"
                  className="button-link"
                  onClick={() => clearPasswordMutation.mutate()}
                  disabled={clearPasswordMutation.isPending}
                >
                  Remove saved password
                </button>
              </>
            )}
          </p>
        </div>

        <div className="modal-actions">
          <button type="submit" disabled={saveMutation.isPending}>
            {saveMutation.isPending ? 'Saving…' : 'Save settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
