import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../store/AuthContext';
import { changePassword } from './api';
import { AlertIcon, EyeIcon, SchoolMarkIcon } from './icons';
import { ThemeToggle } from '../../app/ThemeToggle';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';

const MIN_LENGTH = 8;

function ChangePasswordVisual() {
  return (
    <aside className="login-visual" aria-hidden="true">
      <div className="login-visual-content">
        <h2>Keep your account secure.</h2>
        <p>You&apos;ll need to set a new password before continuing to your dashboard.</p>
      </div>
    </aside>
  );
}

export function ChangePasswordPage() {
  const toast = useToast();
  const { user, updateUser } = useAuth();
  const navigate = useNavigate();

  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const currentRef = useRef(null);
  const passwordRef = useRef(null);
  const confirmRef = useRef(null);

  const validateCurrent = (value) => (!value ? 'Current password is required.' : null);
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

    const currentMessage = validateCurrent(currentPassword);
    const passwordMessage = validatePassword(password);
    const confirmMessage = validateConfirm(confirmPassword);
    setFieldErrors({ currentPassword: currentMessage, password: passwordMessage, confirmPassword: confirmMessage });

    if (currentMessage) {
      currentRef.current?.focus();
      return;
    }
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
      await changePassword(currentPassword, password);
      updateUser({ forcePasswordChange: false });
      if (!user?.schoolId) {
        navigate('/platform/schools');
      } else if (user?.roles?.includes('PARENT')) {
        navigate('/parent/dashboard');
      } else if (user?.schoolStatus === 'pending') {
        navigate('/billing/choose-plan');
      } else {
        navigate('/admin/dashboard');
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update your password. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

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
              <p>You need to change your password before continuing.</p>
            </div>

            <form className="auth-form" onSubmit={handleSubmit} noValidate>
              <div className="auth-field">
                <label htmlFor="currentPassword">Current password</label>
                <input
                  id="currentPassword"
                  ref={currentRef}
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  onBlur={() =>
                    setFieldErrors((prev) => ({ ...prev, currentPassword: validateCurrent(currentPassword) }))
                  }
                  aria-invalid={Boolean(fieldErrors.currentPassword)}
                  aria-describedby={fieldErrors.currentPassword ? 'current-password-error' : undefined}
                  disabled={submitting}
                  required
                />
                {fieldErrors.currentPassword && (
                  <span className="auth-field-error" id="current-password-error" role="alert">
                    <AlertIcon />
                    {fieldErrors.currentPassword}
                  </span>
                )}
              </div>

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
        <ChangePasswordVisual />
      </div>
    </div>
  );
}
