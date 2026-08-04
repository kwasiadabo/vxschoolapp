import { useQuery } from '@tanstack/react-query';
import { fetchAcademicYears, fetchTerms } from './api';

// Single source of truth for "does this school have a current academic
// year and a current term set" — dozens of admin features default their
// own year/term pickers off AcademicYear.isCurrent / Term.isCurrent
// (academicYears.find(y => y.isCurrent)), and behave unpredictably once
// that's missing rather than failing loudly. Centralizes the check so
// every feature that needs to gate on it reports the same answer instead
// of re-deriving it locally.
// `enabled: false` skips both queries entirely — for platform/SUPER_ADMIN
// callers, who administer many schools rather than belonging to one, so
// "the school's current year/term" doesn't apply to them.
export function useCurrentAcademicPeriod({ enabled = true } = {}) {
  const { data: academicYears = [], isLoading: yearsLoading } = useQuery({
    queryKey: ['academic-years'],
    queryFn: fetchAcademicYears,
    enabled,
  });
  const currentYear = academicYears.find((y) => y.isCurrent) || null;

  const { data: terms = [], isLoading: termsLoading } = useQuery({
    queryKey: ['terms', currentYear?.id],
    queryFn: () => fetchTerms(currentYear.id),
    enabled: enabled && !!currentYear,
  });
  const currentTerm = currentYear ? (terms.find((t) => t.isCurrent) || null) : null;

  return {
    ready: !enabled || (!yearsLoading && !(currentYear && termsLoading)),
    currentYear,
    currentTerm,
    hasCurrentYear: !!currentYear,
    hasCurrentTerm: !!currentTerm,
    isComplete: !enabled || (!!currentYear && !!currentTerm),
  };
}
