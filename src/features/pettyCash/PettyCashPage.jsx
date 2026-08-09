import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchPettyCashFund, setUpPettyCashFund, topUpPettyCashFund, fetchPettyCashVouchers, recordPettyCashDisbursement,
  voidPettyCashVoucher, fetchPettyCashReplenishments, recordPettyCashReplenishment,
} from './api';
import { fetchExpenseItems } from '../expenses/api';
import { fetchStaff } from '../staff/api';
import { SearchableSelect } from '../../components/SearchableSelect';
import { CashAccountSelect } from '../accounting/CashAccountSelect';
import { Modal } from '../../components/Modal';
import { formatGHS } from '../../lib/formatCurrency';
import { formatDate } from '../../lib/formatDate';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { CloseIcon, CoinsIcon, ChevronIcon } from '../../app/AppLayout';
import { PageCard } from '../../components/PageCard';
import { DatePicker } from '../../components/DatePicker';

const EMPTY_ARRAY = [];
const today = () => new Date().toISOString().slice(0, 10);

const emptySetupForm = { name: 'Petty Cash', custodianStaffId: '', imprestFloat: '', openingAmount: '' };
const emptyDisbursementForm = {
  voucherDate: today(), paidTo: '', purpose: '', expenseItemId: '', amount: '',
};
const emptyReplenishmentForm = { replenishmentDate: today(), sourceCashAccountId: '', reference: '' };
const emptyTopUpForm = {
  topUpDate: today(), sourceCashAccountId: '', amount: '', reference: '',
};

// Setting up the fund is a one-time step: pick a custodian and the imprest
// float target, optionally seed it with an opening amount. Submitting this
// auto-provisions a dedicated Cash Account behind the scenes (see
// pettyCash/service.js#setUpFund) — the school never has to visit Cash
// Accounts separately for this.
function SetUpFundForm({ onCreated }) {
  const toast = useToast();
  const [form, setForm] = useState(emptySetupForm);
  const { data: staffList = EMPTY_ARRAY } = useQuery({ queryKey: ['staff', 'ACTIVE'], queryFn: () => fetchStaff('ACTIVE') });

  const mutation = useMutation({
    mutationFn: () => setUpPettyCashFund({
      name: form.name || 'Petty Cash',
      custodianStaffId: form.custodianStaffId || undefined,
      imprestFloatPesewas: Math.round(Number(form.imprestFloat) * 100),
      openingAmountPesewas: form.openingAmount ? Math.round(Number(form.openingAmount) * 100) : undefined,
    }),
    onSuccess: () => {
      toast.success('Petty cash fund set up.');
      onCreated();
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to set up petty cash fund.')),
  });

  return (
    <form
      className="modal-form"
      style={{ maxWidth: 480 }}
      onSubmit={(e) => { e.preventDefault(); mutation.mutate(); }}
    >
      <div className="form-field">
        <label htmlFor="petty-cash-name">Fund name</label>
        <input
          id="petty-cash-name"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          disabled={mutation.isPending}
        />
      </div>
      <div className="form-field new-payment-student-search">
        <label id="petty-cash-custodian-label">Custodian</label>
        <SearchableSelect
          options={staffList.map((s) => ({ value: s.id, label: s.fullName }))}
          value={form.custodianStaffId}
          onChange={(custodianStaffId) => setForm({ ...form, custodianStaffId })}
          placeholder="Search staff by name…"
          ariaLabelledBy="petty-cash-custodian-label"
        />
      </div>
      <div className="form-field">
        <label htmlFor="petty-cash-float">Imprest float (GH₵)</label>
        <input
          id="petty-cash-float"
          type="number"
          min="0"
          step="0.01"
          value={form.imprestFloat}
          onChange={(e) => setForm({ ...form, imprestFloat: e.target.value })}
          disabled={mutation.isPending}
          required
        />
        <p className="form-field-hint">The target amount this fund should always hold once replenished.</p>
      </div>
      <div className="form-field">
        <label htmlFor="petty-cash-opening">Opening amount (GH₵, optional)</label>
        <input
          id="petty-cash-opening"
          type="number"
          min="0"
          step="0.01"
          value={form.openingAmount}
          onChange={(e) => setForm({ ...form, openingAmount: e.target.value })}
          disabled={mutation.isPending}
          placeholder="Leave blank if there's nothing in the tin yet"
        />
      </div>
      <div className="modal-actions">
        <button type="submit" disabled={mutation.isPending || !form.imprestFloat}>
          {mutation.isPending ? 'Setting up…' : 'Set up petty cash'}
        </button>
      </div>
    </form>
  );
}

function NewDisbursementModal({
  open, onClose, currentBalancePesewas, onRecorded,
}) {
  const toast = useToast();
  const [form, setForm] = useState(emptyDisbursementForm);
  const { data: expenseItems = EMPTY_ARRAY } = useQuery({ queryKey: ['expense-items'], queryFn: fetchExpenseItems });

  useEffect(() => {
    if (open) setForm(emptyDisbursementForm);
  }, [open]);

  const mutation = useMutation({
    mutationFn: () => recordPettyCashDisbursement({
      voucherDate: form.voucherDate,
      paidTo: form.paidTo,
      purpose: form.purpose,
      expenseItemId: form.expenseItemId || undefined,
      amountPesewas: Math.round(Number(form.amount) * 100),
    }),
    onSuccess: () => {
      toast.success('Disbursement recorded.');
      onRecorded();
      onClose();
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to record disbursement.')),
  });

  const amountPesewas = Math.round(Number(form.amount || 0) * 100);
  const overBalance = amountPesewas > currentBalancePesewas;

  return (
    <Modal open={open} onClose={onClose} title="New disbursement" wide>
      <form className="modal-form modal-form-grid" onSubmit={(e) => { e.preventDefault(); mutation.mutate(); }}>
        <div className="form-field">
          <label htmlFor="pcv-date">Date</label>
          <DatePicker
            id="pcv-date"
            value={form.voucherDate}
            onChange={(e) => setForm({ ...form, voucherDate: e.target.value })}
            disabled={mutation.isPending}
            required
          />
        </div>
        <div className="form-field">
          <label htmlFor="pcv-paid-to">Paid to</label>
          <input
            id="pcv-paid-to"
            value={form.paidTo}
            onChange={(e) => setForm({ ...form, paidTo: e.target.value })}
            disabled={mutation.isPending}
            placeholder="e.g. Kofi's Hardware"
            required
          />
        </div>
        <div className="form-field form-field-span-2">
          <label htmlFor="pcv-purpose">What's this for?</label>
          <input
            id="pcv-purpose"
            value={form.purpose}
            onChange={(e) => setForm({ ...form, purpose: e.target.value })}
            disabled={mutation.isPending}
            placeholder="e.g. Padlock for the store room"
            required
          />
        </div>
        <div className="form-field">
          <label htmlFor="pcv-category">Category (optional)</label>
          <select
            id="pcv-category"
            value={form.expenseItemId}
            onChange={(e) => setForm({ ...form, expenseItemId: e.target.value })}
            disabled={mutation.isPending}
          >
            <option value="">Other</option>
            {expenseItems.map((item) => (
              <option key={item.id} value={item.id}>{item.name}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="pcv-amount">Amount (GH₵)</label>
          <input
            id="pcv-amount"
            type="number"
            min="0"
            step="0.01"
            value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value })}
            disabled={mutation.isPending}
            required
          />
          {overBalance && (
            <p className="form-field-hint" style={{ color: 'var(--destructive)' }}>
              This is more than the float currently holds ({formatGHS(currentBalancePesewas)}).
            </p>
          )}
        </div>
        <div className="modal-actions">
          <button type="submit" disabled={mutation.isPending || overBalance || !form.amount}>
            {mutation.isPending ? 'Recording…' : 'Record disbursement'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

// Funding the float directly — for the first time, or adding money outside
// the normal spend-then-replenish cycle (e.g. raising the target float).
// Unlike ReplenishModal below, the amount here is whatever the custodian's
// admin chooses; it isn't tied to any voucher, and works fine even when
// there's nothing unreimbursed (in fact that's the common case — a brand
// new fund has GH₵0 and no vouchers yet, so Replenish alone can't fund it).
function TopUpModal({ open, onClose, onToppedUp }) {
  const toast = useToast();
  const [form, setForm] = useState(emptyTopUpForm);

  useEffect(() => {
    if (open) setForm(emptyTopUpForm);
  }, [open]);

  const mutation = useMutation({
    mutationFn: () => topUpPettyCashFund({
      amountPesewas: Math.round(Number(form.amount) * 100),
      sourceCashAccountId: form.sourceCashAccountId,
      topUpDate: form.topUpDate,
      reference: form.reference || undefined,
    }),
    onSuccess: () => {
      toast.success('Petty cash float topped up.');
      onToppedUp();
      onClose();
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to top up petty cash.')),
  });

  return (
    <Modal open={open} onClose={onClose} title="Top up float" wide>
      <form className="modal-form modal-form-grid" onSubmit={(e) => { e.preventDefault(); mutation.mutate(); }}>
        <div className="form-field">
          <label htmlFor="pctu-amount">Amount (GH₵)</label>
          <input
            id="pctu-amount"
            type="number"
            min="0"
            step="0.01"
            value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value })}
            disabled={mutation.isPending}
            required
          />
        </div>
        <div className="form-field">
          <label htmlFor="pctu-source">From</label>
          <CashAccountSelect
            id="pctu-source"
            value={form.sourceCashAccountId}
            onChange={(sourceCashAccountId) => setForm({ ...form, sourceCashAccountId })}
            disabled={mutation.isPending}
          />
        </div>
        <div className="form-field">
          <label htmlFor="pctu-date">Date</label>
          <DatePicker
            id="pctu-date"
            value={form.topUpDate}
            onChange={(e) => setForm({ ...form, topUpDate: e.target.value })}
            disabled={mutation.isPending}
            required
          />
        </div>
        <div className="form-field form-field-span-2">
          <label htmlFor="pctu-reference">Reference (optional)</label>
          <input
            id="pctu-reference"
            value={form.reference}
            onChange={(e) => setForm({ ...form, reference: e.target.value })}
            disabled={mutation.isPending}
            placeholder="e.g. cheque number"
          />
        </div>
        <div className="modal-actions">
          <button type="submit" disabled={mutation.isPending || !form.sourceCashAccountId || !form.amount}>
            {mutation.isPending ? 'Topping up…' : 'Top up float'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ReplenishModal({
  open, onClose, unreimbursedTotalPesewas, onReplenished,
}) {
  const toast = useToast();
  const [form, setForm] = useState(emptyReplenishmentForm);

  useEffect(() => {
    if (open) setForm(emptyReplenishmentForm);
  }, [open]);

  const mutation = useMutation({
    mutationFn: () => recordPettyCashReplenishment({
      replenishmentDate: form.replenishmentDate,
      sourceCashAccountId: form.sourceCashAccountId,
      reference: form.reference || undefined,
    }),
    onSuccess: () => {
      toast.success('Petty cash replenished.');
      onReplenished();
      onClose();
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to replenish petty cash.')),
  });

  return (
    <Modal open={open} onClose={onClose} title="Replenish petty cash" wide>
      <p className="cell-muted">
        Unreimbursed vouchers since the last top-up: <strong>{formatGHS(unreimbursedTotalPesewas)}</strong>
      </p>
      <form className="modal-form modal-form-grid" onSubmit={(e) => { e.preventDefault(); mutation.mutate(); }}>
        <div className="form-field">
          <label htmlFor="pcr-source">Replenish from</label>
          <CashAccountSelect
            id="pcr-source"
            value={form.sourceCashAccountId}
            onChange={(sourceCashAccountId) => setForm({ ...form, sourceCashAccountId })}
            disabled={mutation.isPending}
          />
        </div>
        <div className="form-field">
          <label htmlFor="pcr-date">Date</label>
          <DatePicker
            id="pcr-date"
            value={form.replenishmentDate}
            onChange={(e) => setForm({ ...form, replenishmentDate: e.target.value })}
            disabled={mutation.isPending}
            required
          />
        </div>
        <div className="form-field form-field-span-2">
          <label htmlFor="pcr-reference">Reference (optional)</label>
          <input
            id="pcr-reference"
            value={form.reference}
            onChange={(e) => setForm({ ...form, reference: e.target.value })}
            disabled={mutation.isPending}
            placeholder="e.g. cheque number"
          />
        </div>
        <div className="modal-actions">
          <button type="submit" disabled={mutation.isPending || !form.sourceCashAccountId}>
            {mutation.isPending ? 'Replenishing…' : 'Replenish'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function PettyCashPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { hasRole } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();

  const isSchoolAdmin = hasRole('SCHOOL_ADMIN');
  const canDisburse = hasRole('SCHOOL_ADMIN', 'ACCOUNTANT', 'ADMINISTRATOR');

  const [disbursementModalOpen, setDisbursementModalOpen] = useState(false);
  const [replenishModalOpen, setReplenishModalOpen] = useState(false);
  const [topUpModalOpen, setTopUpModalOpen] = useState(false);

  const { data: fund, isLoading: fundLoading } = useQuery({ queryKey: ['petty-cash-fund'], queryFn: fetchPettyCashFund });
  const { data: vouchers = EMPTY_ARRAY, isLoading: vouchersLoading } = useQuery({
    queryKey: ['petty-cash-vouchers'],
    queryFn: () => fetchPettyCashVouchers(),
    enabled: !!fund,
  });
  const { data: replenishments = EMPTY_ARRAY } = useQuery({
    queryKey: ['petty-cash-replenishments'],
    queryFn: fetchPettyCashReplenishments,
    enabled: !!fund,
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['petty-cash-fund'] });
    queryClient.invalidateQueries({ queryKey: ['petty-cash-vouchers'] });
    queryClient.invalidateQueries({ queryKey: ['petty-cash-replenishments'] });
  };

  const voidMutation = useMutation({
    mutationFn: ({ id, reason }) => voidPettyCashVoucher(id, { reason }),
    onSuccess: () => {
      toast.success('Voucher voided.');
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to void voucher.')),
  });

  const handleVoid = async (voucher) => {
    const ok = await confirm({
      title: 'Void this voucher?',
      message: `This reverses the "${voucher.purpose}" disbursement of ${formatGHS(voucher.amountPesewas)}. This cannot be undone.`,
      confirmLabel: 'Void voucher',
      tone: 'danger',
    });
    if (!ok) return;
    voidMutation.mutate({ id: voucher.id, reason: 'Voided from Petty Cash page' });
  };

  if (fundLoading) return <p>Loading…</p>;

  if (!fund) {
    return (
      <div>
        <h2>Petty Cash</h2>
        <p className="page-subhead">
          Set up the school's petty cash float — who holds it, and how much it should always be topped back up to.
          A school only needs one fund; once it&apos;s set up, this becomes the disbursement and replenishment
          page below.
        </p>
        {isSchoolAdmin ? (
          <SetUpFundForm onCreated={invalidateAll} />
        ) : (
          <p className="cell-muted">Only a school admin can set up the petty cash fund.</p>
        )}
      </div>
    );
  }

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><CoinsIcon /></span>
        <div>
          <h2>Petty Cash</h2>
          <p className="page-subhead">
            {fund.name} · Custodian: {fund.custodian?.fullName || 'Unassigned'} — record disbursements as they happen
            and replenish the float from a cash/bank account whenever it runs low.
          </p>
        </div>
        <button
          type="button"
          className="page-header-toggle"
          onClick={() => setHeaderExpanded((v) => !v)}
          aria-expanded={headerExpanded}
          aria-label={headerExpanded ? 'Collapse header' : 'Expand header'}
        >
          <ChevronIcon open={headerExpanded} />
        </button>
      </div>

      <div className="report-summary-grid">
        <div className="report-stat">
          <span className="report-stat-label">Imprest float</span>
          <span className="report-stat-value">{formatGHS(fund.imprestFloatPesewas)}</span>
        </div>
        <div className="report-stat">
          <span className="report-stat-label">Current balance</span>
          <span className="report-stat-value">{formatGHS(fund.currentBalancePesewas)}</span>
        </div>
        <div className="report-stat">
          <span className="report-stat-label">Unreimbursed vouchers</span>
          <span className="report-stat-value">{formatGHS(fund.unreimbursedTotalPesewas)}</span>
        </div>
      </div>

      <PageCard>
        <PageCard.Header>
          <h3>Vouchers</h3>
          <div className="page-header-actions">
            {canDisburse && <button type="button" onClick={() => setDisbursementModalOpen(true)}>New disbursement</button>}
            {isSchoolAdmin && <button type="button" onClick={() => setTopUpModalOpen(true)}>Top up float</button>}
            {isSchoolAdmin && (
              <button
                type="button"
                onClick={() => setReplenishModalOpen(true)}
                disabled={fund.unreimbursedTotalPesewas === 0}
                title={fund.unreimbursedTotalPesewas === 0 ? 'Nothing to replenish yet' : undefined}
              >
                Replenish
              </button>
            )}
          </div>
        </PageCard.Header>
        <PageCard.Body flush>
          {vouchersLoading ? (
            <p style={{ padding: '24px' }}>Loading…</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Voucher #</th>
                    <th>Date</th>
                    <th>Paid to</th>
                    <th>Purpose</th>
                    <th>Category</th>
                    <th className="cell-amount">Amount</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {vouchers.map((voucher) => (
                    <tr key={voucher.id}>
                      <td className="cell-muted">{voucher.voucherNumber}</td>
                      <td>{formatDate(voucher.voucherDate)}</td>
                      <td>{voucher.paidTo}</td>
                      <td>{voucher.purpose}</td>
                      <td className="cell-muted">{voucher.expenseItem?.name || 'Other'}</td>
                      <td className="cell-amount">{formatGHS(voucher.amountPesewas)}</td>
                      <td>
                        {voucher.status === 'VOIDED' ? (
                          <span className="chip chip-amber">Voided</span>
                        ) : voucher.reimbursedAt ? (
                          <span className="chip chip-green">Reimbursed</span>
                        ) : (
                          <span className="chip chip-blue">Unreimbursed</span>
                        )}
                      </td>
                      <td className="row-actions">
                        {isSchoolAdmin && voucher.status === 'ACTIVE' && !voucher.reimbursedAt && (
                          <button
                            type="button"
                            className="row-icon-btn row-icon-btn-void"
                            onClick={() => handleVoid(voucher)}
                            disabled={voidMutation.isPending}
                            aria-label={`Void voucher ${voucher.voucherNumber}`}
                            title="Void"
                          >
                            <CloseIcon />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {vouchers.length === 0 && (
                    <tr>
                      <td colSpan={8} className="cell-muted">No disbursements recorded yet.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </PageCard.Body>
      </PageCard>

      <PageCard>
        <PageCard.Header>
          <h3>Replenishment history</h3>
        </PageCard.Header>
        <PageCard.Body flush>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Source account</th>
                  <th className="cell-amount">Amount</th>
                  <th>Reference</th>
                </tr>
              </thead>
              <tbody>
                {replenishments.map((r) => (
                  <tr key={r.id}>
                    <td>{formatDate(r.replenishmentDate)}</td>
                    <td>{r.sourceCashAccount?.name || '—'}</td>
                    <td className="cell-amount">{formatGHS(r.totalAmountPesewas)}</td>
                    <td className="cell-muted">{r.reference || '—'}</td>
                  </tr>
                ))}
                {replenishments.length === 0 && (
                  <tr>
                    <td colSpan={4} className="cell-muted">No replenishments recorded yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </PageCard.Body>
      </PageCard>

      <NewDisbursementModal
        open={disbursementModalOpen}
        onClose={() => setDisbursementModalOpen(false)}
        currentBalancePesewas={fund.currentBalancePesewas}
        onRecorded={invalidateAll}
      />
      <ReplenishModal
        open={replenishModalOpen}
        onClose={() => setReplenishModalOpen(false)}
        unreimbursedTotalPesewas={fund.unreimbursedTotalPesewas}
        onReplenished={invalidateAll}
      />
      <TopUpModal
        open={topUpModalOpen}
        onClose={() => setTopUpModalOpen(false)}
        onToppedUp={invalidateAll}
      />
    </div>
  );
}
