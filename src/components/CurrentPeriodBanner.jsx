import { Link } from 'react-router-dom';
import { useCurrentAcademicPeriod } from '../features/academic/useCurrentAcademicPeriod';
import { useAuth } from '../store/AuthContext';

// Persistent, non-blocking reminder shown on every admin page (see
// AppLayout) when the school has no current academic year and/or no
// current term — most features silently default off AcademicYear.isCurrent
// / Term.isCurrent, so leaving it unset causes confusing, hard-to-diagnose
// failures well after the point an admin could easily fix it. Specific
// actions that actually depend on it (e.g. Billing's "Generate bills")
// enforce it themselves via RequireCurrentPeriod — this banner is just the
// ambient nudge.
export function CurrentPeriodBanner() {
  const { isPlatform, hasModuleAccess } = useAuth();
  const {
    ready, hasCurrentYear, hasCurrentTerm, isComplete,
  } = useCurrentAcademicPeriod({ enabled: !isPlatform });

  if (!ready || isComplete) return null;

  const message = !hasCurrentYear
    ? 'No current academic year is set — attendance, billing, report cards, and other date-scoped features will '
      + "default unpredictably until one is marked current under Academic Years."
    : !hasCurrentTerm
      ? 'The current academic year has no current term set — term-scoped features will default unpredictably '
        + 'until one is marked current under Academic Years.'
      : null;

  // Only staff who can actually reach Academic Years get the link — anyone
  // else would just bounce off a 403.
  const canFixIt = hasModuleAccess('academicSetup', 'MANAGE');

  return (
    <div className="setup-required-banner" role="status">
      <span>{message}</span>
      {canFixIt ? (
        <Link to="/admin/academic-years" className="setup-required-banner-link">Go to Academic Years</Link>
      ) : (
        <span className="setup-required-banner-link">Ask a school administrator to set this up</span>
      )}
    </div>
  );
}
