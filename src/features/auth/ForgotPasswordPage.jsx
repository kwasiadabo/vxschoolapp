import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { forgotPassword } from './api';
import { AlertIcon, ArrowLeftIcon, CheckCircleIcon, SchoolMarkIcon } from './icons';
import { ThemeToggle } from '../../app/ThemeToggle';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function ForgotPasswordVisual() {
  return (
    <aside className="login-visual" aria-hidden="true">
      <div className="login-visual-content">
        <h2>We&apos;ve got you covered.</h2>
        <p>Enter the email on your account and we&apos;ll send a secure link to reset your password in seconds.</p>
      </div>
    </aside>
  );
}

export function ForgotPasswordPage() {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const emailRef = useRef(null);

  const validateEmail = (value) => {
    if (!value.trim()) return 'Email is required.';
    if (!EMAIL_PATTERN.test(value)) return 'Enter a valid email address.';
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const message = validateEmail(email);
    setEmailError(message);
    if (message) {
      emailRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const data = await forgotPassword(email);
      setResult(data);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Something went wrong. Please try again.'));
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
            <Link to="/login" className="auth-back-link">
              <ArrowLeftIcon />
              Back to sign in
            </Link>

            <div className="auth-card-header">
              <span className="auth-crest">
                <SchoolMarkIcon />
              </span>
              <h1>Forgot your password?</h1>
              <p>Enter your email and we&apos;ll send you a link to reset it.</p>
            </div>

            {result ? (
              <div>
                <p className="auth-success" role="status">
                  <CheckCircleIcon />
                  {result.message}
                </p>
                {result.resetUrl && (
                  <div className="auth-dev-note">
                    <strong>Dev mode — no email/SMS provider configured yet</strong>
                    <a href={result.resetUrl}>{result.resetUrl}</a>
                  </div>
                )}
              </div>
            ) : (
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
                    onBlur={() => setEmailError(validateEmail(email))}
                    aria-invalid={Boolean(emailError)}
                    aria-describedby={emailError ? 'email-error' : undefined}
                    disabled={submitting}
                    required
                  />
                  {emailError && (
                    <span className="auth-field-error" id="email-error" role="alert">
                      <AlertIcon />
                      {emailError}
                    </span>
                  )}
                </div>

                <button type="submit" className="auth-submit login-diagonal-submit" disabled={submitting}>
                  {submitting && <span className="auth-spinner" aria-hidden="true" />}
                  {submitting ? 'Sending…' : 'Send reset link'}
                </button>
              </form>
            )}
          </div>
        </div>
        <ForgotPasswordVisual />
      </div>
    </div>
  );
}
