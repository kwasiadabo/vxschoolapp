import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { verifyPayment } from './api';
import { useAuth } from '../../store/AuthContext';
import { AlertIcon, CheckCircleIcon, SchoolMarkIcon } from '../auth/icons';
import { ThemeToggle } from '../../app/ThemeToggle';
import { getErrorMessage } from '../../lib/errorMessage';

export function BillingCallbackPage() {
  const [searchParams] = useSearchParams();
  const reference = searchParams.get('reference');
  const { updateUser } = useAuth();
  const [state, setState] = useState('loading');
  const [error, setError] = useState(null);
  const [purpose, setPurpose] = useState(null);

  useEffect(() => {
    if (!reference) {
      setError('No payment reference was provided.');
      setState('error');
      return undefined;
    }

    let cancelled = false;
    verifyPayment(reference)
      .then((data) => {
        if (cancelled) return;
        if (data.purpose === 'training') {
          updateUser({ trainingPaymentStatus: 'paid' });
        } else {
          updateUser({
            schoolStatus: data.school.status,
            schoolPlanCode: data.school.planCode,
            subscriptionExpiresAt: data.school.subscriptionExpiresAt,
          });
        }
        setPurpose(data.purpose);
        setState('success');
      })
      .catch((err) => {
        if (cancelled) return;
        setError(getErrorMessage(err, 'We could not verify your payment.'));
        setState('error');
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reference]);

  return (
    <div className="auth-page">
      <ThemeToggle fixed />
      <div className="auth-card">
        <div className="auth-card-header">
          <span className="auth-crest">
            <SchoolMarkIcon />
          </span>
          <h1>
            {state === 'loading' && 'Confirming payment…'}
            {state === 'success' && 'Payment successful'}
            {state === 'error' && 'Payment issue'}
          </h1>
        </div>

        {state === 'success' && (
          <>
            <p className="auth-success" role="status">
              <CheckCircleIcon />
              {purpose === 'training' ? 'Training payment received.' : 'Your school is now active.'}
            </p>
            <Link to="/admin/dashboard" className="auth-submit auth-submit-spaced">
              Continue to dashboard
            </Link>
          </>
        )}

        {state === 'error' && (
          <>
            <p className="form-error" role="alert" aria-live="assertive">
              <AlertIcon />
              {error}
            </p>
            <Link to="/billing/choose-plan" className="auth-submit auth-submit-spaced">
              Try again
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
