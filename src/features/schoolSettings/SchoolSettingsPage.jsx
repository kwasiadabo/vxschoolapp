import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchSchoolSettings, updateSchoolSettings, updateHeadteacherSignature, removeHeadteacherSignature,
} from './api';
import { useToast } from '../../store/ToastContext';
import { useAuth } from '../../store/AuthContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { MessagingIcon } from '../../app/AppLayout';
import { PageCard } from '../../components/PageCard';

const emptyForm = {
  smsSenderId: '', emailUser: '', emailAppPassword: '', paymentInstructions: '',
};

const MAX_SIGNATURE_BYTES = 2 * 1024 * 1024;
const ALLOWED_SIGNATURE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];

export function SchoolSettingsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { updateUser } = useAuth();

  const [form, setForm] = useState(emptyForm);
  const [signatureError, setSignatureError] = useState(null);
  const signatureInputRef = useRef(null);

  const { data, isLoading } = useQuery({ queryKey: ['school-settings'], queryFn: fetchSchoolSettings });

  // Only smsSenderId/emailUser are pre-filled from the server — the app
  // password is write-only (never sent back to the browser once set), so
  // that field always starts blank; `data.emailAppPasswordSet` drives the
  // "configured" status shown next to it instead.
  useEffect(() => {
    if (data) {
      setForm((prev) => ({
        ...prev,
        smsSenderId: data.smsSenderId || '',
        emailUser: data.emailUser || '',
        paymentInstructions: data.paymentInstructions || '',
      }));
    }
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: updateSchoolSettings,
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['school-settings'] });
      setForm((prev) => ({ ...prev, emailAppPassword: '' }));
      updateUser({ schoolPaymentInstructions: result.paymentInstructions });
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

  const signatureMutation = useMutation({
    mutationFn: updateHeadteacherSignature,
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['school-settings'] });
      updateUser({ schoolHeadteacherSignatureUrl: result.headteacherSignatureUrl });
      toast.success('Headteacher’s signature saved.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to save signature.')),
  });

  const removeSignatureMutation = useMutation({
    mutationFn: removeHeadteacherSignature,
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['school-settings'] });
      updateUser({ schoolHeadteacherSignatureUrl: result.headteacherSignatureUrl });
      toast.success('Signature removed.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to remove signature.')),
  });

  const handleSignatureChange = (e) => {
    const file = e.target.files?.[0] || null;
    setSignatureError(null);
    if (!file) return;
    if (!ALLOWED_SIGNATURE_TYPES.includes(file.type)) {
      setSignatureError('Signature must be a PNG, JPEG, WebP, or SVG image.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_SIGNATURE_BYTES) {
      setSignatureError('Signature must be 2MB or smaller.');
      e.target.value = '';
      return;
    }
    signatureMutation.mutate(file, {
      onSettled: () => {
        if (signatureInputRef.current) signatureInputRef.current.value = '';
      },
    });
  };

  if (isLoading) return <p>Loading…</p>;

  return (
    <div>
      <div className="dashboard-hero">
        <div className="dashboard-hero-icon" aria-hidden="true">
          <MessagingIcon />
        </div>
        <div className="dashboard-hero-body">
          <h2>Messaging Settings</h2>
          <p className="dashboard-subhead">
            Your school&apos;s own SMS Sender ID and Gmail account, used whenever this school sends SMS or email
            (payment receipts, debt reminders, and Compose messages). Each school sends under its own identity rather
            than a shared platform one, so parents recognize who the message is from.
          </p>
        </div>
      </div>

      <PageCard>
        <form onSubmit={handleSubmit}>
          <PageCard.Body style={{ maxWidth: 480 }} className="modal-form">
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
          </PageCard.Body>

          <PageCard.Footer>
            <div className="modal-actions">
              <button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? 'Saving…' : 'Save settings'}
              </button>
            </div>
          </PageCard.Footer>
        </form>
      </PageCard>

      <PageCard>
        <PageCard.Header>
          <h3>Headteacher&apos;s Signature</h3>
        </PageCard.Header>
        <PageCard.Body style={{ maxWidth: 480 }} className="modal-form">
          <div className="form-field">
            <label htmlFor="settings-signature">Signature image</label>
            <div className="logo-upload">
              <span className="logo-preview">
                {data?.headteacherSignatureUrl && <img src={data.headteacherSignatureUrl} alt="" />}
              </span>
              <div className="logo-upload-controls">
                <input
                  id="settings-signature"
                  ref={signatureInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={handleSignatureChange}
                  disabled={signatureMutation.isPending}
                />
                {signatureError ? (
                  <span className="auth-field-error" role="alert">{signatureError}</span>
                ) : (
                  <p className="form-field-hint">
                    Printed on report cards in place of the blank Headteacher&apos;s Signature line, once uploaded.
                    {data?.headteacherSignatureUrl && (
                      <>
                        {' '}
                        <button
                          type="button"
                          className="button-link"
                          onClick={() => removeSignatureMutation.mutate()}
                          disabled={removeSignatureMutation.isPending}
                        >
                          Remove signature
                        </button>
                      </>
                    )}
                  </p>
                )}
              </div>
            </div>
          </div>
        </PageCard.Body>
      </PageCard>

      <PageCard>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate({ paymentInstructions: form.paymentInstructions });
          }}
        >
          <PageCard.Header>
            <h3>Bill Payment Instructions</h3>
          </PageCard.Header>
          <PageCard.Body style={{ maxWidth: 480 }} className="modal-form">
            <div className="form-field">
              <label htmlFor="settings-payment-instructions">Instructions</label>
              <textarea
                id="settings-payment-instructions"
                rows={4}
                maxLength={1000}
                value={form.paymentInstructions}
                onChange={(e) => setForm({ ...form, paymentInstructions: e.target.value })}
                placeholder="e.g. Pay before the 5th of each month. Bring a copy of your receipt to the office."
              />
              <p className="form-field-hint">Shown on every student&apos;s confirmed bill, next to the payment accounts.</p>
            </div>
          </PageCard.Body>
          <PageCard.Footer>
            <div className="modal-actions">
              <button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? 'Saving…' : 'Save instructions'}
              </button>
            </div>
          </PageCard.Footer>
        </form>
      </PageCard>
    </div>
  );
}
