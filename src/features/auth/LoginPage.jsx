import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../store/AuthContext';
import { login } from './api';
import { AlertIcon, EyeIcon, SchoolMarkIcon } from './icons';
import { ThemeToggle } from '../../app/ThemeToggle';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function LoginPage() {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const { login: setAuth } = useAuth();
  const navigate = useNavigate();

  const emailRef = useRef(null);
  const passwordRef = useRef(null);

  const validateEmail = (value) => {
    if (!value.trim()) return 'Email is required.';
    if (!EMAIL_PATTERN.test(value)) return 'Enter a valid email address.';
    return null;
  };

  const validatePassword = (value) => {
    if (!value) return 'Password is required.';
    return null;
  };

  const handleBlur = (field) => () => {
    const message = field === 'email' ? validateEmail(email) : validatePassword(password);
    setFieldErrors((prev) => ({ ...prev, [field]: message }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const emailMessage = validateEmail(email);
    const passwordMessage = validatePassword(password);
    setFieldErrors({ email: emailMessage, password: passwordMessage });

    if (emailMessage) {
      emailRef.current?.focus();
      return;
    }
    if (passwordMessage) {
      passwordRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const result = await login(email, password);
      setAuth(result);
      if (!result.user.schoolId) {
        navigate('/platform/schools');
      } else if (result.user.roles?.includes('PARENT')) {
        navigate('/parent/dashboard');
      } else if (result.user.schoolStatus === 'pending') {
        navigate('/billing/choose-plan');
      } else {
        navigate('/admin/dashboard');
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Login failed. Check your details and try again.'));
      emailRef.current?.focus();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page login-page">
      <ThemeToggle fixed />
      <div className="auth-card">
        <div className="auth-card-header">
          <span className="auth-crest">
            <SchoolMarkIcon />
          </span>
          <p className="auth-wordmark">VX School</p>
          <h1>Sign in to your account</h1>
          <p>Enter your credentials to continue.</p>
        </div>

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
            <div className="auth-field">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                ref={emailRef}
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onBlur={handleBlur('email')}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? 'email-error' : undefined}
                disabled={submitting}
                required
              />
              {fieldErrors.email && (
                <span className="auth-field-error" id="email-error" role="alert">
                  <AlertIcon />
                  {fieldErrors.email}
                </span>
              )}
            </div>

            <div className="auth-field">
              <div className="auth-field-row">
                <label htmlFor="password">Password</label>
                <Link to="/forgot-password" className="auth-inline-link" tabIndex={submitting ? -1 : 0}>
                  Forgot password?
                </Link>
              </div>
              <div className="auth-input-wrap">
                <input
                  id="password"
                  ref={passwordRef}
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onBlur={handleBlur('password')}
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={fieldErrors.password ? 'password-error' : undefined}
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
              {fieldErrors.password && (
                <span className="auth-field-error" id="password-error" role="alert">
                  <AlertIcon />
                  {fieldErrors.password}
                </span>
              )}
            </div>

            <button type="submit" className="auth-submit" disabled={submitting}>
              {submitting && <span className="auth-spinner" aria-hidden="true" />}
              {submitting ? 'Signing in…' : 'Sign in'}
            </button>
        </form>
      </div>
    </div>
  );
}
