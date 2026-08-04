import { useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { resetPassword } from './api';
import { AlertIcon, CheckCircleIcon, EyeIcon, SchoolMarkIcon } from './icons';
import { ThemeToggle } from '../../app/ThemeToggle';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';

const MIN_LENGTH = 8;

function ResetPasswordVisual() {
  return (
    <aside className="login-visual" aria-hidden="true">
      <div className="login-visual-content">
        <h2>Almost there.</h2>
        <p>Choose a strong new password to finish securing your account.</p>
      </div>
    </aside>
  );
}

export function ResetPasswordPage() {
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const passwordRef = useRef(null);
  const confirmRef = useRef(null);

  const validatePassword = (value) => {
    if (!value) return 'Password is required.';
    if (value.length < MIN_LENGTH) return `Password must be at least ${MIN_LENGTH} characters.`;
    return null;
  };

  const validateConfirm = (value, current = password) => {
    if (!value) return 'Confirm your new password.';
    if (value !== current) return 'Passwords do not match.';
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const passwordMessage = validatePassword(password);
    const confirmMessage = validateConfirm(confirmPassword);
    setFieldErrors({ password: passwordMessage, confirmPassword: confirmMessage });

    if (passwordMessage) {
      passwordRef.current?.focus();
      return;
    }
    if (confirmMessage) {
      confirmRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      await resetPassword(token, password);
      setDone(true);
    } catch (err) {
      toast.error(getErrorMessage(err, 'This reset link is invalid or has expired.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (!token) {
    return (
      <div className="auth-page login-page">
        <ThemeToggle fixed />
        <div className="login-diagonal-card">
          <div className="login-form-panel">
            <div className="auth-card">
              <div className="auth-card-header">
                <span className="auth-crest">
                  <SchoolMarkIcon />
                </span>
                <h1>Invalid reset link</h1>
                <p>This link is missing its token. Request a new one to continue.</p>
              </div>
              <Link to="/forgot-password" className="auth-submit login-diagonal-submit">
                Request a new link
              </Link>
            </div>
          </div>
          <ResetPasswordVisual />
        </div>
      </div>
    );
  }

  if (done) {
    return (
      <div className="auth-page login-page">
        <ThemeToggle fixed />
        <div className="login-diagonal-card">
          <div className="login-form-panel">
            <div className="auth-card">
              <div className="auth-card-header">
                <span className="auth-crest">
                  <SchoolMarkIcon />
                </span>
                <h1>Password updated</h1>
              </div>
              <p className="auth-success" role="status">
                <CheckCircleIcon />
                Your password has been changed. You can now sign in with your new password.
              </p>
              <Link to="/login" className="auth-submit login-diagonal-submit auth-submit-spaced">
                Go to sign in
              </Link>
            </div>
          </div>
          <ResetPasswordVisual />
        </div>
      </div>
    );
  }

  return (
    <div className="auth-page login-page">
      <ThemeToggle fixed />
      <div className="login-diagonal-card">
        <div className="login-form-panel">
          <div className="auth-card">
            <div className="auth-card-header">
              <span className="auth-crest">
                <SchoolMarkIcon />
              </span>
              <h1>Set a new password</h1>
              <p>Choose a new password for your account.</p>
            </div>

            <form className="auth-form" onSubmit={handleSubmit} noValidate>
              <div className="auth-field">
                <label htmlFor="password">New password</label>
                <div className="auth-input-wrap">
                  <input
                    id="password"
                    ref={passwordRef}
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onBlur={() => setFieldErrors((prev) => ({ ...prev, password: validatePassword(password) }))}
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby={fieldErrors.password ? 'password-error' : 'password-hint'}
                    disabled={submitting}
                    required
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
                {fieldErrors.password ? (
                  <span className="auth-field-error" id="password-error" role="alert">
                    <AlertIcon />
                    {fieldErrors.password}
                  </span>
                ) : (
                  <p className="auth-hint" id="password-hint">
                    At least {MIN_LENGTH} characters.
                  </p>
                )}
              </div>

              <div className="auth-field">
                <label htmlFor="confirmPassword">Confirm new password</label>
                <input
                  id="confirmPassword"
                  ref={confirmRef}
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  onBlur={() =>
                    setFieldErrors((prev) => ({ ...prev, confirmPassword: validateConfirm(confirmPassword) }))
                  }
                  aria-invalid={Boolean(fieldErrors.confirmPassword)}
                  aria-describedby={fieldErrors.confirmPassword ? 'confirm-error' : undefined}
                  disabled={submitting}
                  required
                />
                {fieldErrors.confirmPassword && (
                  <span className="auth-field-error" id="confirm-error" role="alert">
                    <AlertIcon />
                    {fieldErrors.confirmPassword}
                  </span>
                )}
              </div>

              <button type="submit" className="auth-submit login-diagonal-submit" disabled={submitting}>
                {submitting && <span className="auth-spinner" aria-hidden="true" />}
                {submitting ? 'Updating…' : 'Update password'}
              </button>
            </form>
          </div>
        </div>
        <ResetPasswordVisual />
      </div>
    </div>
  );
}
