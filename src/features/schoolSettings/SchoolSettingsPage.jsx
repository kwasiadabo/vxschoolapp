import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchSchoolSettings, updateSchoolSettings, updateHeadteacherSignature, removeHeadteacherSignature,
  updateSchoolLogo, removeSchoolLogo,
} from './api';
import { useToast } from '../../store/ToastContext';
import { useAuth } from '../../store/AuthContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { isValidHexColor } from '../../lib/colorContrast';
import { ID_CARD_TEMPLATES, DEFAULT_BRAND_COLOR, DEFAULT_BRAND_COLOR_SECONDARY } from '../students/idCardTemplates';
import { IdCardDocument } from '../students/IdCardDocument';
import { buildIdCardQrDataUrl } from '../students/idCardPdf';
import { PageCard } from '../../components/PageCard';
import { ChevronIcon, MessagingIcon } from '../../app/AppLayout';

const emptyForm = {
  smsSenderId: '', emailUser: '', emailAppPassword: '', paymentInstructions: '',
};

const MAX_SIGNATURE_BYTES = 2 * 1024 * 1024;
const ALLOWED_SIGNATURE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];

const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const ALLOWED_LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];

// A stand-in student for the template preview — real student data isn't
// fetched on this page at all, and a preview shouldn't require the admin to
// have one on hand just to see what a template looks like.
const PREVIEW_STUDENT = {
  id: 'preview-student',
  fullName: 'Ama Mensah',
  studentNumber: 'SIS2026-0001',
  dateOfBirth: '2015-05-12',
  gender: 'FEMALE',
  photoUrl: null,
  currentClassAssignment: null,
};

export function SchoolSettingsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const queryClient = useQueryClient();
  const { user, updateUser, hasRole } = useAuth();
  const canManageLogo = hasRole('SCHOOL_ADMIN', 'ADMINISTRATOR', 'HEAD_TEACHER');
  const [previewQrDataUrl, setPreviewQrDataUrl] = useState(null);

  useEffect(() => {
    let cancelled = false;
    buildIdCardQrDataUrl(PREVIEW_STUDENT, 'preview').then((url) => {
      if (!cancelled) setPreviewQrDataUrl(url);
    });
    return () => { cancelled = true; };
  }, []);

  const [form, setForm] = useState(emptyForm);
  const [signatureError, setSignatureError] = useState(null);
  const signatureInputRef = useRef(null);
  const [logoError, setLogoError] = useState(null);
  const logoInputRef = useRef(null);

  const { data, isLoading } = useQuery({ queryKey: ['school-settings'], queryFn: fetchSchoolSettings });

  // Only smsSenderId/emailUser are pre-filled from the server — the app
  // password is write-only (never sent back to the browser once set), so
  // that field always starts blank; `data.emailAppPasswordSet` drives the
  // "configured" status shown next to it instead.
  const [branding, setBranding] = useState({ brandColor: '', brandColorSecondary: '', idCardTemplate: 'classic' });

  useEffect(() => {
    if (data) {
      setForm((prev) => ({
        ...prev,
        smsSenderId: data.smsSenderId || '',
        emailUser: data.emailUser || '',
        paymentInstructions: data.paymentInstructions || '',
      }));
      setBranding({
        brandColor: data.brandColor || '',
        brandColorSecondary: data.brandColorSecondary || '',
        idCardTemplate: data.idCardTemplate || 'classic',
      });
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

  const brandingMutation = useMutation({
    mutationFn: updateSchoolSettings,
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['school-settings'] });
      updateUser({
        schoolBrandColor: result.brandColor,
        schoolBrandColorSecondary: result.brandColorSecondary,
        schoolIdCardTemplate: result.idCardTemplate,
      });
      toast.success('Branding saved.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to save branding.')),
  });

  const handleBrandingSubmit = (e) => {
    e.preventDefault();
    brandingMutation.mutate(branding);
  };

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

  const logoMutation = useMutation({
    mutationFn: updateSchoolLogo,
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['school-settings'] });
      updateUser({ schoolLogoUrl: result.logoUrl });
      toast.success('School logo saved. It now replaces the logo everywhere in the app.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to save logo.')),
  });

  const removeLogoMutation = useMutation({
    mutationFn: removeSchoolLogo,
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['school-settings'] });
      updateUser({ schoolLogoUrl: result.logoUrl });
      toast.success('Logo removed.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to remove logo.')),
  });

  const handleLogoChange = (e) => {
    const file = e.target.files?.[0] || null;
    setLogoError(null);
    if (!file) return;
    if (!ALLOWED_LOGO_TYPES.includes(file.type)) {
      setLogoError('Logo must be a PNG, JPEG, WebP, or SVG image.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      setLogoError('Logo must be 2MB or smaller.');
      e.target.value = '';
      return;
    }
    logoMutation.mutate(file, {
      onSettled: () => {
        if (logoInputRef.current) logoInputRef.current.value = '';
      },
    });
  };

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
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><MessagingIcon /></span>
        <div className="page-header-text">
          <h2>Messaging Settings</h2>
          <p className="page-subhead">
            Your school&apos;s own SMS Sender ID and Gmail account, used whenever this school sends SMS or email
            (payment receipts, debt reminders, and Compose messages). Each school sends under its own identity rather
            than a shared platform one, so parents recognize who the message is from.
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
        <PageCard.Header>
          <h3>School Logo</h3>
        </PageCard.Header>
        <PageCard.Body style={{ maxWidth: 480 }} className="modal-form">
          <div className="form-field">
            <label htmlFor="settings-logo">Logo image</label>
            <div className="logo-upload">
              <span className="logo-preview logo-preview-large">
                {data?.logoUrl && <img src={data.logoUrl} alt="" />}
              </span>
              {canManageLogo ? (
                <div className="logo-upload-controls">
                  <input
                    id="settings-logo"
                    ref={logoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    onChange={handleLogoChange}
                    disabled={logoMutation.isPending}
                  />
                  {logoError ? (
                    <span className="auth-field-error" role="alert">{logoError}</span>
                  ) : (
                    <p className="form-field-hint">
                      Replaces the school logo everywhere in the app — sidebar, login page, ID cards, report
                      cards, and every PDF export — as soon as it&apos;s uploaded.
                      {data?.logoUrl && (
                        <>
                          {' '}
                          <button
                            type="button"
                            className="button-link"
                            onClick={() => removeLogoMutation.mutate()}
                            disabled={removeLogoMutation.isPending}
                          >
                            Remove logo
                          </button>
                        </>
                      )}
                    </p>
                  )}
                </div>
              ) : (
                <div className="logo-upload-controls">
                  <p className="form-field-hint">Only an Administrator or Headmaster can change the school logo.</p>
                </div>
              )}
            </div>
          </div>
        </PageCard.Body>
      </PageCard>

      <PageCard>
        <form onSubmit={handleBrandingSubmit}>
          <PageCard.Header>
            <h3>Branding</h3>
          </PageCard.Header>
          <PageCard.Body style={{ maxWidth: 680 }} className="modal-form">
            <div className="form-field">
              <label htmlFor="settings-brand-color">Primary color</label>
              <div className="brand-color-field">
                <input
                  id="settings-brand-color"
                  type="color"
                  className="subject-color-input"
                  value={isValidHexColor(branding.brandColor) ? branding.brandColor : DEFAULT_BRAND_COLOR}
                  onChange={(e) => setBranding((prev) => ({ ...prev, brandColor: e.target.value }))}
                />
                <input
                  type="text"
                  className="brand-color-hex-input"
                  value={branding.brandColor}
                  onChange={(e) => setBranding((prev) => ({ ...prev, brandColor: e.target.value }))}
                  placeholder={DEFAULT_BRAND_COLOR}
                  maxLength={7}
                  aria-label="Primary color hex code"
                />
              </div>
              <p className="form-field-hint">
                The main header/band color on printed student ID cards.
                {branding.brandColor && (
                  <>
                    {' '}
                    <button type="button" className="button-link" onClick={() => setBranding((prev) => ({ ...prev, brandColor: '' }))}>
                      Reset to default
                    </button>
                  </>
                )}
              </p>
            </div>

            <div className="form-field">
              <label htmlFor="settings-brand-color-secondary">Secondary color</label>
              <div className="brand-color-field">
                <input
                  id="settings-brand-color-secondary"
                  type="color"
                  className="subject-color-input"
                  value={isValidHexColor(branding.brandColorSecondary) ? branding.brandColorSecondary : DEFAULT_BRAND_COLOR_SECONDARY}
                  onChange={(e) => setBranding((prev) => ({ ...prev, brandColorSecondary: e.target.value }))}
                />
                <input
                  type="text"
                  className="brand-color-hex-input"
                  value={branding.brandColorSecondary}
                  onChange={(e) => setBranding((prev) => ({ ...prev, brandColorSecondary: e.target.value }))}
                  placeholder={DEFAULT_BRAND_COLOR_SECONDARY}
                  maxLength={7}
                  aria-label="Secondary color hex code"
                />
              </div>
              <p className="form-field-hint">
                Used for accents on templates that use two colors (photo ring, stripe, footer).
                {branding.brandColorSecondary && (
                  <>
                    {' '}
                    <button
                      type="button"
                      className="button-link"
                      onClick={() => setBranding((prev) => ({ ...prev, brandColorSecondary: '' }))}
                    >
                      Reset to default
                    </button>
                  </>
                )}
              </p>
            </div>

            <div className="form-field">
              <label id="settings-id-card-template-label">ID card template</label>
              <div className="id-card-template-picker">
                <div
                  className="radio-option-group id-card-template-options"
                  role="radiogroup"
                  aria-labelledby="settings-id-card-template-label"
                >
                  {ID_CARD_TEMPLATES.map((t) => (
                    <label key={t.value} className={`radio-option${branding.idCardTemplate === t.value ? ' active' : ''}`}>
                      <input
                        type="radio"
                        name="id-card-template"
                        checked={branding.idCardTemplate === t.value}
                        onChange={() => setBranding((prev) => ({ ...prev, idCardTemplate: t.value }))}
                      />
                      <span className="radio-option-body">
                        <span className="radio-option-label">{t.label}</span>
                        <span className="radio-option-hint">{t.description}</span>
                      </span>
                    </label>
                  ))}
                </div>
                <div className="id-card-template-preview">
                  <IdCardDocument
                    template={branding.idCardTemplate}
                    student={PREVIEW_STUDENT}
                    className="Basic 6"
                    schoolName={user?.schoolName}
                    schoolLogoUrl={user?.schoolLogoUrl}
                    academicYearName="2025 - 2026"
                    qrDataUrl={previewQrDataUrl}
                    brandColor={branding.brandColor}
                    brandColorSecondary={branding.brandColorSecondary}
                  />
                  <p className="id-card-template-preview-label">Preview</p>
                </div>
              </div>
            </div>
          </PageCard.Body>
          <PageCard.Footer>
            <div className="modal-actions">
              <button type="submit" disabled={brandingMutation.isPending}>
                {brandingMutation.isPending ? 'Saving…' : 'Save branding'}
              </button>
            </div>
          </PageCard.Footer>
        </form>
      </PageCard>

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
