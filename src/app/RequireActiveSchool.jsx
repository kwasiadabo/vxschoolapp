import { Navigate } from 'react-router-dom';
import { useAuth } from '../store/AuthContext';

// A school-scoped admin account whose school hasn't chosen a plan yet must
// finish that step before reaching any other admin route; once a plan is
// chosen, a still-unpaid mandatory onboarding training is a second gate.
// Parents can never choose a plan or owe training, so they're exempt from
// both. trainingPaymentStatus is null (not the string 'pending') for
// schools provisioned before this feature existed — never gated.
export function RequireActiveSchool({ children }) {
  const { user } = useAuth();

  if (user?.schoolId && !user.roles?.includes('PARENT')) {
    if (user.schoolStatus === 'pending') {
      return <Navigate to="/billing/choose-plan" replace />;
    }
    if (user.trainingPaymentStatus === 'pending') {
      return <Navigate to="/billing/pay-training" replace />;
    }
  }
  return children;
}
