import { useMutation, useQuery } from '@tanstack/react-query';
import { fetchMyTraining, initializeTrainingPayment } from './api';
import { useAuth } from '../../store/AuthContext';
import { CheckCircleIcon, SchoolMarkIcon } from '../auth/icons';
import { ThemeToggle } from '../../app/ThemeToggle';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';

const MODE_LABELS = { IN_PERSON: 'In-Person', ONLINE: 'Online' };

function formatGHS(pesewas) {
  return `GH₵ ${(pesewas / 100).toLocaleString()}`;
}

// Second, separate gate after plan choice (see App.jsx.
// RequireActiveSchool.jsx redirects here once schoolStatus is past
// 'pending' but trainingPaymentStatus is still 'pending') — the mandatory
// one-time 3-day onboarding training, mode/attendee count fixed at
// provisioning time, paid once via the same Paystack pipeline as the
// subscription (billing/service.js#initializeTrainingPayment).
export function PayTrainingPage() {
  const toast = useToast();
  const { user, logout } = useAuth();

  const { data: training, isLoading } = useQuery({
    queryKey: ['billing', 'my-training'],
    queryFn: fetchMyTraining,
  });

  const payMutation = useMutation({
    mutationFn: initializeTrainingPayment,
    onSuccess: (data) => {
      window.location.href = data.authorizationUrl;
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Could not start payment.')),
  });

  return (
    <div className="billing-page">
      <ThemeToggle fixed />
      <div className="billing-page-header">
        <span className="auth-crest">
          <SchoolMarkIcon />
        </span>
        <h1>Pay your mandatory onboarding training</h1>
        <p>Signed in as {user?.email}. This one-time fee covers your school&apos;s 3-day onboarding training.</p>
      </div>

      {isLoading ? (
        <p>Loading…</p>
      ) : training && (
        <div className="landing-pricing-grid billing-pricing-grid">
          <div className="landing-price-card landing-price-card-highlight">
            <span className="landing-price-badge">Mandatory, one-time</span>
            <h3>{MODE_LABELS[training.mode] || training.mode} training</h3>
            <p className="landing-price-amount">
              {formatGHS(training.costPesewas)} <span>one-time</span>
            </p>
            <p className="landing-price-description">
              3 days, up to {training.attendeeCount} attendee{training.attendeeCount === 1 ? '' : 's'}.
            </p>
            <ul className="landing-price-features">
              <li><CheckCircleIcon />3-day onboarding training</li>
              <li><CheckCircleIcon />{MODE_LABELS[training.mode] || training.mode} delivery</li>
              <li><CheckCircleIcon />Up to {training.attendeeCount} attendees</li>
            </ul>
            <button
              type="button"
              className="landing-btn landing-btn-primary"
              disabled={payMutation.isPending}
              onClick={() => payMutation.mutate()}
            >
              {payMutation.isPending ? 'Redirecting…' : 'Pay training fee'}
            </button>
          </div>
        </div>
      )}

      <button type="button" className="landing-link billing-page-logout" onClick={logout}>
        Sign out
      </button>
    </div>
  );
}
