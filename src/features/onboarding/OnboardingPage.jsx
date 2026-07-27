import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../store/AuthContext';
import { registerSchool } from './api';
import { AlertIcon, EyeIcon, SchoolMarkIcon } from '../auth/icons';
import { ThemeToggle } from '../../app/ThemeToggle';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SCHOOL_CODE_PATTERN = /^[A-Z0-9]{2,3}$/;
const MIN_PASSWORD_LENGTH = 8;
const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const ALLOWED_LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
// Mirrors backend/src/config/training.js — mandatory 3-day onboarding
// training, paid once, max 15 attendees.
const MAX_TRAINING_ATTENDEES = 15;
const TRAINING_COSTS_GHS = { IN_PERSON: 3700, ONLINE: 2500 };

const emptyForm = {
  name: '',
  code: '',
  address: '',
  phone: '',
  email: '',
  studentPopulation: '',
  smsSenderId: '',
  emailUser: '',
  emailAppPassword: '',
  adminEmail: '',
  adminPassword: '',
  confirmPassword: '',
  trainingMode: '',
  trainingAttendeeCount: '',
};

export function OnboardingPage() {
  const toast = useToast();
  const { login: setAuth } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState(emptyForm);
  const [fieldErrors, setFieldErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [logoFile, setLogoFile] = useState(null);
  const [logoError, setLogoError] = useState(null);
  const [logoPreview, setLogoPreview] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const fileInputRef = useRef(null);
  const nameRef = useRef(null);
  const codeRef = useRef(null);
  const studentPopulationRef = useRef(null);
  const trainingModeRef = useRef(null);
  const trainingAttendeeCountRef = useRef(null);
  const adminEmailRef = useRef(null);
  const adminPasswordRef = useRef(null);
  const confirmPasswordRef = useRef(null);

  useEffect(() => {
    if (!logoFile) {
      setLogoPreview(null);
      return undefined;
    }
    const url = URL.createObjectURL(logoFile);
    setLogoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [logoFile]);

  const validators = {
    name: (v) => (!v.trim() ? 'School name is required.' : null),
    code: (v) => {
      if (!v.trim()) return 'School code is required.';
      if (!SCHOOL_CODE_PATTERN.test(v.trim().toUpperCase())) return '2-3 letters/digits, e.g. "UG".';
      return null;
    },
    email: (v) => (v.trim() && !EMAIL_PATTERN.test(v) ? 'Enter a valid email address.' : null),
    adminEmail: (v) => {
      if (!v.trim()) return 'Email is required.';
      if (!EMAIL_PATTERN.test(v)) return 'Enter a valid email address.';
      return null;
    },
    adminPassword: (v) => {
      if (!v) return 'Password is required.';
      if (v.length < MIN_PASSWORD_LENGTH) return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
      return null;
    },
    studentPopulation: (v) => {
      if (!v || Number(v) < 1) return 'Enter the current number of students.';
      return null;
    },
    trainingMode: (v) => (!v ? 'Choose in-person or online training.' : null),
    trainingAttendeeCount: (v) => {
      if (!v || Number(v) < 1) return 'Enter the number of attendees.';
      if (Number(v) > MAX_TRAINING_ATTENDEES) return `Maximum ${MAX_TRAINING_ATTENDEES} attendees.`;
      return null;
    },
    confirmPassword: (v) => {
      if (!v) return 'Confirm your password.';
      if (v !== form.adminPassword) return 'Passwords do not match.';
      return null;
    },
  };

  const handleBlur = (field) => () => {
    setFieldErrors((prev) => ({ ...prev, [field]: validators[field](form[field]) }));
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

  const focusRefs = {
    name: nameRef,
    code: codeRef,
    studentPopulation: studentPopulationRef,
    trainingMode: trainingModeRef,
    trainingAttendeeCount: trainingAttendeeCountRef,
    adminEmail: adminEmailRef,
    adminPassword: adminPasswordRef,
    confirmPassword: confirmPasswordRef,
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const nextErrors = {};
    Object.entries(validators).forEach(([field, validate]) => {
      const message = validate(form[field]);
      if (message) nextErrors[field] = message;
    });
    setFieldErrors(nextErrors);

    const firstInvalid = ['name', 'code', 'studentPopulation', 'trainingMode', 'trainingAttendeeCount', 'adminEmail', 'adminPassword', 'confirmPassword', 'email'].find(
      (f) => nextErrors[f],
    );
    if (firstInvalid) {
      focusRefs[firstInvalid]?.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const { confirmPassword: _confirmPassword, ...fields } = form;
      const result = await registerSchool({ ...fields, logoFile });
      setAuth(result);
      navigate('/billing/choose-plan');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not create your school. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="onboarding-page">
      <ThemeToggle fixed />
      <div className="onboarding-card">
        <div className="onboarding-header">
          <span className="auth-crest">
            <SchoolMarkIcon />
          </span>
          <h1>Set up your school</h1>
          <p>Tell us about your school and create your administrator account.</p>
        </div>

        <div className="provision-card">
          <form className="provision-form" onSubmit={handleSubmit} noValidate>
            <fieldset>
              <legend>School details</legend>
              <div className="provision-grid">
                <div className="form-field">
                  <label htmlFor="name">School name *</label>
                  <input
                    id="name"
                    ref={nameRef}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    onBlur={handleBlur('name')}
                    aria-invalid={Boolean(fieldErrors.name)}
                    aria-describedby={fieldErrors.name ? 'name-error' : undefined}
                    disabled={submitting}
                  />
                  {fieldErrors.name && (
                    <span className="auth-field-error" id="name-error" role="alert">
                      <AlertIcon />
                      {fieldErrors.name}
                    </span>
                  )}
                </div>

                <div className="form-field">
                  <label htmlFor="code">School code *</label>
                  <input
                    id="code"
                    ref={codeRef}
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                    onBlur={handleBlur('code')}
                    maxLength={3}
                    aria-invalid={Boolean(fieldErrors.code)}
                    aria-describedby={fieldErrors.code ? 'code-error' : 'code-hint'}
                    disabled={submitting}
                  />
                  {fieldErrors.code ? (
                    <span className="auth-field-error" id="code-error" role="alert">
                      <AlertIcon />
                      {fieldErrors.code}
                    </span>
                  ) : (
                    <p className="form-field-hint" id="code-hint">
                      2-3 letters/digits, unique to your school — prefixes every student number (e.g. &quot;UG-2026-004501&quot;).
                    </p>
                  )}
                </div>

                <div className="form-field">
                  <label htmlFor="studentPopulation">Current student population *</label>
                  <input
                    id="studentPopulation"
                    ref={studentPopulationRef}
                    type="number"
                    min={1}
                    value={form.studentPopulation}
                    onChange={(e) => setForm({ ...form, studentPopulation: e.target.value })}
                    onBlur={handleBlur('studentPopulation')}
                    aria-invalid={Boolean(fieldErrors.studentPopulation)}
                    aria-describedby={fieldErrors.studentPopulation ? 'studentPopulation-error' : 'studentPopulation-hint'}
                    disabled={submitting}
                  />
                  {fieldErrors.studentPopulation ? (
                    <span className="auth-field-error" id="studentPopulation-error" role="alert">
                      <AlertIcon />
                      {fieldErrors.studentPopulation}
                    </span>
                  ) : (
                    <p className="form-field-hint" id="studentPopulation-hint">Used to determine your pricing tier.</p>
                  )}
                </div>

                <div className="form-field span-2">
                  <label htmlFor="address">Address / Location</label>
                  <input
                    id="address"
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    disabled={submitting}
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="phone">Phone</label>
                  <input
                    id="phone"
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    disabled={submitting}
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="email">School email</label>
                  <input
                    id="email"
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    onBlur={handleBlur('email')}
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={fieldErrors.email ? 'email-error' : undefined}
                    disabled={submitting}
                  />
                  {fieldErrors.email && (
                    <span className="auth-field-error" id="email-error" role="alert">
                      <AlertIcon />
                      {fieldErrors.email}
                    </span>
                  )}
                </div>

                <div className="form-field span-2">
                  <label htmlFor="logo">Logo</label>
                  <div className="logo-upload">
                    <span className="logo-preview">
                      {logoPreview ? <img src={logoPreview} alt="" /> : <SchoolMarkIcon />}
                    </span>
                    <div className="logo-upload-controls">
                      <input
                        id="logo"
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/svg+xml"
                        onChange={handleLogoChange}
                        disabled={submitting}
                        aria-describedby={logoError ? 'logo-error' : 'logo-hint'}
                      />
                      {logoError ? (
                        <span className="auth-field-error" id="logo-error" role="alert">
                          <AlertIcon />
                          {logoError}
                        </span>
                      ) : (
                        <p className="form-field-hint" id="logo-hint">
                          PNG, JPEG, WebP, or SVG. Up to 2MB. Optional.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </fieldset>

            <fieldset>
              <legend>Messaging (optional)</legend>
              <p className="form-field-hint" style={{ margin: '-0.25rem 0 0.75rem' }}>
                Lets your school send SMS/email under its own identity (payment receipts, debt reminders). You can skip
                this now and add it later from Settings.
              </p>
              <div className="provision-grid">
                <div className="form-field">
                  <label htmlFor="smsSenderId">SMS Sender ID</label>
                  <input
                    id="smsSenderId"
                    value={form.smsSenderId}
                    onChange={(e) => setForm({ ...form, smsSenderId: e.target.value })}
                    maxLength={20}
                    disabled={submitting}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="emailUser">Gmail address</label>
                  <input
                    id="emailUser"
                    type="email"
                    value={form.emailUser}
                    onChange={(e) => setForm({ ...form, emailUser: e.target.value })}
                    disabled={submitting}
                  />
                </div>
                <div className="form-field span-2">
                  <label htmlFor="emailAppPassword">Gmail App Password</label>
                  <input
                    id="emailAppPassword"
                    type="password"
                    autoComplete="new-password"
                    value={form.emailAppPassword}
                    onChange={(e) => setForm({ ...form, emailAppPassword: e.target.value })}
                    disabled={submitting}
                  />
                  <p className="form-field-hint">
                    A <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer">Gmail App Password</a>, not your regular password.
                  </p>
                </div>
              </div>
            </fieldset>

            <fieldset>
              <legend>Mandatory onboarding training</legend>
              <p className="form-field-hint" style={{ margin: '-0.25rem 0 0.75rem' }}>
                A 3-day training, up to 15 attendees, paid once. In-Person costs GH₵ {TRAINING_COSTS_GHS.IN_PERSON.toLocaleString()};
                Online costs GH₵ {TRAINING_COSTS_GHS.ONLINE.toLocaleString()}.
              </p>
              <div className="provision-grid">
                <div className="form-field">
                  <span id="trainingMode-label">Training mode *</span>
                  <div className="radio-group" role="radiogroup" aria-labelledby="trainingMode-label">
                    <label>
                      <input
                        type="radio"
                        name="trainingMode"
                        ref={trainingModeRef}
                        value="IN_PERSON"
                        checked={form.trainingMode === 'IN_PERSON'}
                        onChange={(e) => setForm({ ...form, trainingMode: e.target.value })}
                        onBlur={handleBlur('trainingMode')}
                        disabled={submitting}
                      />
                      In-Person (GH₵ {TRAINING_COSTS_GHS.IN_PERSON.toLocaleString()})
                    </label>
                    <label>
                      <input
                        type="radio"
                        name="trainingMode"
                        value="ONLINE"
                        checked={form.trainingMode === 'ONLINE'}
                        onChange={(e) => setForm({ ...form, trainingMode: e.target.value })}
                        onBlur={handleBlur('trainingMode')}
                        disabled={submitting}
                      />
                      Online (GH₵ {TRAINING_COSTS_GHS.ONLINE.toLocaleString()})
                    </label>
                  </div>
                  {fieldErrors.trainingMode && (
                    <span className="auth-field-error" role="alert">
                      <AlertIcon />
                      {fieldErrors.trainingMode}
                    </span>
                  )}
                </div>

                <div className="form-field">
                  <label htmlFor="trainingAttendeeCount">Number of attendees *</label>
                  <input
                    id="trainingAttendeeCount"
                    ref={trainingAttendeeCountRef}
                    type="number"
                    min={1}
                    max={MAX_TRAINING_ATTENDEES}
                    value={form.trainingAttendeeCount}
                    onChange={(e) => setForm({ ...form, trainingAttendeeCount: e.target.value })}
                    onBlur={handleBlur('trainingAttendeeCount')}
                    aria-invalid={Boolean(fieldErrors.trainingAttendeeCount)}
                    aria-describedby={fieldErrors.trainingAttendeeCount ? 'trainingAttendeeCount-error' : 'trainingAttendeeCount-hint'}
                    disabled={submitting}
                  />
                  {fieldErrors.trainingAttendeeCount ? (
                    <span className="auth-field-error" id="trainingAttendeeCount-error" role="alert">
                      <AlertIcon />
                      {fieldErrors.trainingAttendeeCount}
                    </span>
                  ) : (
                    <p className="form-field-hint" id="trainingAttendeeCount-hint">Maximum {MAX_TRAINING_ATTENDEES}.</p>
                  )}
                </div>
              </div>
            </fieldset>

            <fieldset>
              <legend>Your administrator account</legend>
              <div className="provision-grid">
                <div className="form-field span-2">
                  <label htmlFor="adminEmail">Email *</label>
                  <input
                    id="adminEmail"
                    ref={adminEmailRef}
                    type="email"
                    autoComplete="email"
                    value={form.adminEmail}
                    onChange={(e) => setForm({ ...form, adminEmail: e.target.value })}
                    onBlur={handleBlur('adminEmail')}
                    aria-invalid={Boolean(fieldErrors.adminEmail)}
                    aria-describedby={fieldErrors.adminEmail ? 'admin-email-error' : undefined}
                    disabled={submitting}
                  />
                  {fieldErrors.adminEmail && (
                    <span className="auth-field-error" id="admin-email-error" role="alert">
                      <AlertIcon />
                      {fieldErrors.adminEmail}
                    </span>
                  )}
                </div>

                <div className="form-field">
                  <label htmlFor="adminPassword">Password *</label>
                  <div className="auth-input-wrap">
                    <input
                      id="adminPassword"
                      ref={adminPasswordRef}
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={form.adminPassword}
                      onChange={(e) => setForm({ ...form, adminPassword: e.target.value })}
                      onBlur={handleBlur('adminPassword')}
                      aria-invalid={Boolean(fieldErrors.adminPassword)}
                      aria-describedby={fieldErrors.adminPassword ? 'admin-password-error' : 'admin-password-hint'}
                      disabled={submitting}
                    />
                    <button
                      type="button"
                      className="auth-toggle-visibility"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      tabIndex={-1}
                    >
                      <EyeIcon open={showPassword} />
                    </button>
                  </div>
                  {fieldErrors.adminPassword ? (
                    <span className="auth-field-error" id="admin-password-error" role="alert">
                      <AlertIcon />
                      {fieldErrors.adminPassword}
                    </span>
                  ) : (
                    <p className="form-field-hint" id="admin-password-hint">
                      At least {MIN_PASSWORD_LENGTH} characters.
                    </p>
                  )}
                </div>

                <div className="form-field">
                  <label htmlFor="confirmPassword">Confirm password *</label>
                  <input
                    id="confirmPassword"
                    ref={confirmPasswordRef}
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={form.confirmPassword}
                    onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                    onBlur={handleBlur('confirmPassword')}
                    aria-invalid={Boolean(fieldErrors.confirmPassword)}
                    aria-describedby={fieldErrors.confirmPassword ? 'confirm-password-error' : undefined}
                    disabled={submitting}
                  />
                  {fieldErrors.confirmPassword && (
                    <span className="auth-field-error" id="confirm-password-error" role="alert">
                      <AlertIcon />
                      {fieldErrors.confirmPassword}
                    </span>
                  )}
                </div>
              </div>
            </fieldset>

            <div className="provision-actions">
              <button type="submit" className="auth-submit" disabled={submitting}>
                {submitting && <span className="auth-spinner" aria-hidden="true" />}
                {submitting ? 'Creating your school…' : 'Create my school'}
              </button>
            </div>
          </form>
        </div>

        <p className="onboarding-footer-link">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
