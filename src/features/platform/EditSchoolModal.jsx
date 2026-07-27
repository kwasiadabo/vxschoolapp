import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Modal } from '../../components/Modal';
import { updateSchool } from './api';
import { apiBaseURL } from '../../lib/apiClient';
import { AlertIcon } from '../auth/icons';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const ALLOWED_LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];

function logoSrc(logoUrl) {
  return logoUrl ? `${apiBaseURL}${logoUrl}` : null;
}

// `school` is the row being edited (from the schools list), or null when
// the modal is closed — the form is (re)seeded from it whenever it changes,
// since this one modal instance is reused across every row. Mirrors
// financials/EditPaymentModal.jsx's seed-from-prop pattern.
export function EditSchoolModal({ school, onClose }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [logoFile, setLogoFile] = useState(null);
  const [logoError, setLogoError] = useState(null);
  const [logoPreview, setLogoPreview] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (school) {
      setForm({
        name: school.name || '',
        address: school.address || '',
        phone: school.phone || '',
        email: school.email || '',
        studentPopulation: school.studentPopulation ?? '',
        smsSenderId: school.smsSenderId || '',
        emailUser: school.emailUser || '',
        emailAppPassword: '',
      });
      setFieldErrors({});
      setLogoFile(null);
      setLogoError(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } else {
      setForm(null);
    }
  }, [school]);

  useEffect(() => {
    if (!logoFile) {
      setLogoPreview(null);
      return undefined;
    }
    const url = URL.createObjectURL(logoFile);
    setLogoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [logoFile]);

  const updateMutation = useMutation({
    mutationFn: (payload) => updateSchool(school.id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['platform', 'schools'] });
      toast.success('School updated.');
      onClose();
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to update school.')),
  });

  const validators = {
    name: (v) => (!v.trim() ? 'School name is required.' : null),
    email: (v) => (v.trim() && !EMAIL_PATTERN.test(v) ? 'Enter a valid email address.' : null),
    studentPopulation: (v) => (!v || Number(v) < 1 ? 'Enter the current number of students.' : null),
  };

  const handleBlur = (field) => () => {
    const validate = validators[field];
    if (!validate) return;
    setFieldErrors((prev) => ({ ...prev, [field]: validate(form[field]) }));
  };

  const handleLogoChange = (e) => {
    const file = e.target.files?.[0] || null;
    setLogoError(null);
    if (!file) {
      setLogoFile(null);
      return;
    }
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
    setLogoFile(file);
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    const nextErrors = {};
    Object.entries(validators).forEach(([field, validate]) => {
      const message = validate(form[field]);
      if (message) nextErrors[field] = message;
    });
    setFieldErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;

    updateMutation.mutate({ ...form, logoFile });
  };

  return (
    <Modal open={!!school} onClose={onClose} title={school ? `Edit ${school.name}` : 'Edit school'} wide>
      {form && (
        <form className="modal-form modal-form-grid" onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="edit-school-name">School name *</label>
            <input
              id="edit-school-name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              onBlur={handleBlur('name')}
              aria-invalid={Boolean(fieldErrors.name)}
              disabled={updateMutation.isPending}
            />
            {fieldErrors.name && (
              <span className="auth-field-error" role="alert"><AlertIcon />{fieldErrors.name}</span>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="edit-school-population">Current student population *</label>
            <input
              id="edit-school-population"
              type="number"
              min={1}
              value={form.studentPopulation}
              onChange={(e) => setForm({ ...form, studentPopulation: e.target.value })}
              onBlur={handleBlur('studentPopulation')}
              aria-invalid={Boolean(fieldErrors.studentPopulation)}
              disabled={updateMutation.isPending}
            />
            {fieldErrors.studentPopulation ? (
              <span className="auth-field-error" role="alert"><AlertIcon />{fieldErrors.studentPopulation}</span>
            ) : (
              <p className="form-field-hint">Used for this school&apos;s next pricing-tier evaluation.</p>
            )}
          </div>

          <div className="form-field form-field-span-2">
            <label htmlFor="edit-school-address">Address / Location</label>
            <input
              id="edit-school-address"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              disabled={updateMutation.isPending}
            />
          </div>

          <div className="form-field">
            <label htmlFor="edit-school-phone">Phone</label>
            <input
              id="edit-school-phone"
              type="tel"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              disabled={updateMutation.isPending}
            />
          </div>

          <div className="form-field">
            <label htmlFor="edit-school-email">Email</label>
            <input
              id="edit-school-email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              onBlur={handleBlur('email')}
              aria-invalid={Boolean(fieldErrors.email)}
              disabled={updateMutation.isPending}
            />
            {fieldErrors.email && (
              <span className="auth-field-error" role="alert"><AlertIcon />{fieldErrors.email}</span>
            )}
          </div>

          <div className="form-field form-field-span-2">
            <label htmlFor="edit-school-logo">Logo</label>
            <div className="logo-upload">
              <span className="logo-preview">
                {(logoPreview || logoSrc(school?.logoUrl)) && (
                  <img src={logoPreview || logoSrc(school.logoUrl)} alt="" />
                )}
              </span>
              <div className="logo-upload-controls">
                <input
                  id="edit-school-logo"
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={handleLogoChange}
                  disabled={updateMutation.isPending}
                />
                {logoError ? (
                  <span className="auth-field-error" role="alert"><AlertIcon />{logoError}</span>
                ) : (
                  <p className="form-field-hint">Leave blank to keep the current logo.</p>
                )}
              </div>
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="edit-school-sms-sender">SMS Sender ID</label>
            <input
              id="edit-school-sms-sender"
              value={form.smsSenderId}
              onChange={(e) => setForm({ ...form, smsSenderId: e.target.value })}
              maxLength={20}
              disabled={updateMutation.isPending}
            />
          </div>
          <div className="form-field">
            <label htmlFor="edit-school-email-user">Gmail address</label>
            <input
              id="edit-school-email-user"
              type="email"
              value={form.emailUser}
              onChange={(e) => setForm({ ...form, emailUser: e.target.value })}
              disabled={updateMutation.isPending}
            />
          </div>
          <div className="form-field form-field-span-2">
            <label htmlFor="edit-school-email-app-password">Gmail App Password</label>
            <input
              id="edit-school-email-app-password"
              type="password"
              autoComplete="new-password"
              value={form.emailAppPassword}
              onChange={(e) => setForm({ ...form, emailAppPassword: e.target.value })}
              disabled={updateMutation.isPending}
            />
            <p className="form-field-hint">Leave blank to keep the current password.</p>
          </div>

          <div className="modal-actions">
            <button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
