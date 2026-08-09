import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { verifyFeePayment } from './api';
import { formatGHS } from '../../lib/formatCurrency';
import { AlertIcon, CheckCircleIcon, SchoolMarkIcon } from '../auth/icons';
import { ThemeToggle } from '../../app/ThemeToggle';
import { getErrorMessage } from '../../lib/errorMessage';

export function ChildBillingCallbackPage() {
  const [searchParams] = useSearchParams();
  const reference = searchParams.get('reference') || searchParams.get('trxref');
  const studentId = searchParams.get('studentId');
  const queryClient = useQueryClient();
  const [state, setState] = useState('loading');
  const [error, setError] = useState(null);
  const [balancePesewas, setBalancePesewas] = useState(null);

  useEffect(() => {
    if (!reference) {
      setError('No payment reference was provided.');
      setState('error');
      return undefined;
    }

    let cancelled = false;
    verifyFeePayment(reference)
      .then((data) => {
        if (cancelled) return;
        queryClient.invalidateQueries({ queryKey: ['parent-child-bills', studentId] });
        queryClient.invalidateQueries({ queryKey: ['parent-children'] });
        setBalancePesewas(data.balancePesewas);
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

  const backTo = studentId ? `/parent/children/${studentId}/bills` : '/parent/children';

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
              {balancePesewas > 0
                ? `Payment received. Remaining balance: ${formatGHS(balancePesewas)}.`
                : 'Payment received. This bill is now fully settled.'}
            </p>
            <Link to={backTo} className="auth-submit auth-submit-spaced">
              Back to bills
            </Link>
          </>
        )}

        {state === 'error' && (
          <>
            <p className="form-error" role="alert" aria-live="assertive">
              <AlertIcon />
              {error}
            </p>
            <Link to={backTo} className="auth-submit auth-submit-spaced">
              Back to bills
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
