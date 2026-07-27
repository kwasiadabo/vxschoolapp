import { useQuery } from '@tanstack/react-query';
import { fetchCashAccounts } from './api';

// Shared "which cash/bank/mobile-money account received this" dropdown,
// used by every payment-recording form (fee payments, levy payments,
// admission payments, expense mark-paid) — every one of those postings
// needs to know which named CashAccount to debit/credit in the GL.
export function CashAccountSelect({
  id, value, onChange, disabled, className = 'account-select',
}) {
  const { data: cashAccounts = [] } = useQuery({
    queryKey: ['cash-accounts', 'active'],
    queryFn: () => fetchCashAccounts({ isActive: true }),
  });

  return (
    <select id={id} className={className} value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} required>
      <option value="">Select an account…</option>
      {cashAccounts.map((account) => (
        <option key={account.id} value={account.id}>{account.name}</option>
      ))}
    </select>
  );
}
