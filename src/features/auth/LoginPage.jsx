import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth, resolveHomePath } from '../../store/AuthContext';
import { login } from './api';
import { fetchPublicSchool } from '../tenantSite/api';
import { AlertIcon, CheckCircleIcon, EyeIcon, SchoolMarkIcon } from './icons';
import { ThemeToggle } from '../../app/ThemeToggle';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const VISUAL_HIGHLIGHTS = [
  'Admissions, attendance and academics in one place',
  'Fee collection, invoicing and financial reporting',
  'Built for how Ghanaian pre-tertiary schools run',
];

function LoginVisual({ school }) {
  return (
    <aside className="login-visual" aria-hidden="true">
      <div className="login-visual-content">
        <h2>Welcome back{school?.name ? ` to ${school.name}` : ''}.</h2>
        <p>Sign in to manage admissions, academics, finance and communication for your school.</p>
        <ul className="login-visual-list">
          {VISUAL_HIGHLIGHTS.map((item) => (
            <li key={item}>
              <CheckCircleIcon />
              {item}
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}

export function LoginPage() {
  const toast = useToast();
  const { schoolCode } = useParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const { login: setAuth } = useAuth();
  const navigate = useNavigate();

  // Purely cosmetic — schoolCode is only ever used to look up branding, never
  // sent to the login call itself. A 404/bad code just falls back to generic
  // branding below rather than blocking the form.
  const { data: school } = useQuery({
    queryKey: ['public-school', schoolCode],
    queryFn: () => fetchPublicSchool(schoolCode),
    enabled: !!schoolCode,
    retry: false,
  });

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
      navigate(resolveHomePath(result.user));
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
      <div className="login-diagonal-card">
        <div className="login-form-panel">
          <div className="auth-card">
            <div className="auth-card-header">
              <span className="auth-crest">
                {school?.logoUrl ? <img src={school.logoUrl} alt="" /> : <SchoolMarkIcon />}
              </span>
              <p className="auth-wordmark">{school?.name || 'VX School'}</p>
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

              <button type="submit" className="auth-submit login-diagonal-submit" disabled={submitting}>
                {submitting && <span className="auth-spinner" aria-hidden="true" />}
                {submitting ? 'Signing in…' : 'Sign in'}
              </button>
            </form>
          </div>
        </div>
        <LoginVisual school={school} />
      </div>
    </div>
  );
}
