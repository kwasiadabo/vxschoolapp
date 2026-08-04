import { Link } from 'react-router-dom';
import { useCurrentAcademicPeriod } from '../features/academic/useCurrentAcademicPeriod';
import { useAuth } from '../store/AuthContext';

// Blocks a specific action/section (not the whole page) that genuinely
// can't behave correctly without a current academic year/term — e.g.
// generating bills, which resolves "the" academic year off isCurrent when
// none is explicitly picked. Renders `children` once both are set; renders
// a short blocked-state message in their place otherwise. Pair with
// CurrentPeriodBanner (shown app-wide) for the ambient reminder — this is
// the hard stop at the point of action.
export function RequireCurrentPeriod({ children, action = 'this' }) {
  const { isPlatform, hasModuleAccess } = useAuth();
  const {
    ready, hasCurrentYear, hasCurrentTerm, isComplete,
  } = useCurrentAcademicPeriod({ enabled: !isPlatform });

  if (!ready) return null;
  if (isComplete) return children;

  const whatsMissing = hasCurrentYear ? 'a current term' : 'a current academic year and term';
  const canFixIt = hasModuleAccess('academicSetup', 'MANAGE');

  return (
    <div className="setup-required-panel">
      <p>
        {`Set ${whatsMissing} before ${action} — it's how the school-wide default period is resolved.`}
      </p>
      {canFixIt ? (
        <Link to="/admin/academic-years">Go to Academic Years</Link>
      ) : (
        <span>Ask a school administrator to set this up.</span>
      )}
    </div>
  );
}
