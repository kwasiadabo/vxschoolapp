import { useMutation, useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { fetchPlans, fetchMyTier, initializePayment, startTrial } from './api';
import { useAuth } from '../../store/AuthContext';
import { CheckCircleIcon, SchoolMarkIcon } from '../auth/icons';
import { ThemeToggle } from '../../app/ThemeToggle';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';

function formatAmount(plan) {
  if (plan.amountPesewas === 0) return 'Free';
  return `GH₵ ${(plan.amountPesewas / 100).toLocaleString()}`;
}

function formatPeriod(plan) {
  return plan.interval === 'trial' ? 'for 30 days' : `per ${plan.interval}`;
}

export function ChoosePlanPage() {
  const toast = useToast();
  const { user, updateUser, logout } = useAuth();
  const navigate = useNavigate();

  const { data: plans = [], isLoading } = useQuery({
    queryKey: ['billing', 'plans'],
    queryFn: fetchPlans,
  });

  // Tier is server-derived from student population — not a free client
  // choice — so this drives a single read-only "your plan" card instead of
  // a clickable picker for the paid tiers. The trial plan (below) is still a
  // real, clickable choice.
  const { data: myTier, isLoading: isTierLoading } = useQuery({
    queryKey: ['billing', 'my-tier'],
    queryFn: fetchMyTier,
  });

  const trialMutation = useMutation({
    mutationFn: startTrial,
    onSuccess: (data) => {
      updateUser({
        schoolStatus: data.school.status,
        schoolPlanCode: data.school.planCode,
        subscriptionExpiresAt: data.school.subscriptionExpiresAt,
      });
      navigate('/admin/dashboard');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Could not start your trial.')),
  });

  const payMutation = useMutation({
    mutationFn: initializePayment,
    onSuccess: (data) => {
      window.location.href = data.authorizationUrl;
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Could not start payment.')),
  });

  const busy = trialMutation.isPending || payMutation.isPending;
  const trialPlan = plans.find((plan) => plan.amountPesewas === 0);

  return (
    <div className="billing-page">
      <ThemeToggle fixed />
      <div className="billing-page-header">
        <span className="auth-crest">
          <SchoolMarkIcon />
        </span>
        <h1>Choose a plan to activate your school</h1>
        <p>Signed in as {user?.email}. Pick a plan to finish setting up your school.</p>
      </div>

      {isLoading || isTierLoading ? (
        <p>Loading plans…</p>
      ) : (
        <div className="landing-pricing-grid billing-pricing-grid">
          {trialPlan && (
            <div className="landing-price-card">
              <h3>{trialPlan.name}</h3>
              <p className="landing-price-amount">
                {formatAmount(trialPlan)} <span>{formatPeriod(trialPlan)}</span>
              </p>
              <p className="landing-price-description">{trialPlan.description}</p>
              <ul className="landing-price-features">
                {trialPlan.features.map((feature) => (
                  <li key={feature}>
                    <CheckCircleIcon />
                    {feature}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="landing-btn landing-btn-secondary"
                disabled={busy}
                onClick={() => trialMutation.mutate()}
              >
                {trialMutation.isPending ? 'Starting…' : 'Start free trial'}
              </button>
            </div>
          )}

          {myTier?.plan && (
            <div className="landing-price-card landing-price-card-highlight">
              <span className="landing-price-badge">Your plan</span>
              <h3>{myTier.plan.name}</h3>
              <p className="landing-price-amount">
                {formatAmount(myTier.plan)} <span>{formatPeriod(myTier.plan)}</span>
              </p>
              <p className="landing-price-description">
                Based on your current population of {myTier.populationUsed} student{myTier.populationUsed === 1 ? '' : 's'}.
              </p>
              <ul className="landing-price-features">
                {myTier.plan.features.map((feature) => (
                  <li key={feature}>
                    <CheckCircleIcon />
                    {feature}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="landing-btn landing-btn-primary"
                disabled={busy}
                onClick={() => payMutation.mutate()}
              >
                {payMutation.isPending ? 'Redirecting…' : 'Continue to payment'}
              </button>
            </div>
          )}
        </div>
      )}

      <button type="button" className="landing-link billing-page-logout" onClick={logout}>
        Sign out
      </button>
    </div>
  );
}
