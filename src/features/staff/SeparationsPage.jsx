import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchStaff, separateStaffMember, reactivateStaffMember } from './api';
import { setUserStatus } from '../users/api';
import { formatDate } from '../../lib/formatDate';
import { Modal } from '../../components/Modal';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PersonExitIcon, RepeatIcon, ChevronIcon } from '../../app/AppLayout';
import { DatePicker } from '../../components/DatePicker';

const SEPARATION_TYPE_LABELS = {
  RESIGNATION: 'Resignation',
  TERMINATION: 'Termination',
  RETIREMENT: 'Retirement',
  END_OF_CONTRACT: 'End of contract',
  DEATH: 'Death',
};

const emptySeparationForm = {
  separationType: 'RESIGNATION', separationReason: '', lastWorkingDay: '', rehireEligible: true,
};

export function SeparationsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [separationStaff, setSeparationStaff] = useState(null);
  const [separationForm, setSeparationForm] = useState(emptySeparationForm);

  const { data: staff = [], isLoading } = useQuery({
    queryKey: ['staff'],
    queryFn: () => fetchStaff(),
  });

  const activeStaff = useMemo(() => {
    const query = search.trim().toLowerCase();
    return staff.filter((member) => {
      if (member.status !== 'ACTIVE') return false;
      if (query) return member.fullName.toLowerCase().includes(query) || (member.phone || '').toLowerCase().includes(query);
      return true;
    });
  }, [staff, search]);

  const separatedStaff = useMemo(() => staff.filter((member) => member.status !== 'ACTIVE'), [staff]);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['staff'] });

  const separateMutation = useMutation({
    mutationFn: async ({ staffId, payload, userId }) => {
      const result = await separateStaffMember(staffId, payload);
      if (userId) await setUserStatus(userId, 'disabled');
      return result;
    },
    onSuccess: () => {
      invalidate();
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setSeparationStaff(null);
      toast.success('Staff member separated.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to separate staff member.')),
  });

  const reactivateMutation = useMutation({
    mutationFn: async (member) => {
      const result = await reactivateStaffMember(member.id);
      if (member.User?.id) await setUserStatus(member.User.id, 'active');
      return result;
    },
    onSuccess: () => {
      invalidate();
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success('Staff member reactivated.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to reactivate staff member.')),
  });

  const openSeparationModal = (member) => {
    setSeparationForm(emptySeparationForm);
    setSeparationStaff(member);
  };

  const handleReactivate = async (member) => {
    const ok = await confirm({
      title: 'Reactivate this staff member?',
      message: `Reactivate ${member.fullName}?`,
      confirmLabel: 'Reactivate',
    });
    if (!ok) return;
    reactivateMutation.mutate(member);
  };

  const handleSubmitSeparation = async (e) => {
    e.preventDefault();
    const ok = await confirm({
      title: 'Separate this staff member?',
      message: `Separating ${separationStaff.fullName} will block their login account, stop them being `
        + 'included in future payroll runs, and remove them from staff pickers used for class/subject '
        + 'assignments and duty rosters. This can be reversed later by reactivating them.',
      confirmLabel: 'Separate',
      tone: 'danger',
    });
    if (!ok) return;
    separateMutation.mutate({
      staffId: separationStaff.id,
      payload: separationForm,
      userId: separationStaff.User?.id,
    });
  };

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><PersonExitIcon /></span>
        <div className="page-header-text">
          <h2>Separations</h2>
          <p className="page-subhead">
            Record a staff member&apos;s resignation, termination, retirement, or end of contract, and
            reactivate anyone who returns. Separated staff keep their history but drop off active rosters and
            payroll.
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

      <div className="table-toolbar">
        <input
          className="table-search"
          placeholder="Search active staff by name or phone"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {isLoading ? (
        <p>Loading…</p>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr><th>#</th><th>Name</th><th>Position</th><th></th></tr>
            </thead>
            <tbody>
              {activeStaff.map((member, index) => (
                <tr key={member.id}>
                  <td className="cell-muted">{index + 1}</td>
                  <td>{member.fullName}</td>
                  <td className="cell-muted">{member.position}</td>
                  <td>
                    <div className="row-actions">
                      <button
                        type="button"
                        className="row-icon-btn row-icon-btn-withdraw"
                        onClick={() => openSeparationModal(member)}
                        aria-label={`Separate ${member.fullName}`}
                        title="Separate"
                      >
                        <PersonExitIcon />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {activeStaff.length === 0 && (
                <tr><td colSpan={4} className="cell-muted">No active staff match this search.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <h3>Separated staff</h3>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>#</th><th>Name</th><th>Type</th><th>Last working day</th><th>Reason</th><th>Rehire eligible</th><th></th>
            </tr>
          </thead>
          <tbody>
            {separatedStaff.map((member, index) => (
              <tr key={member.id}>
                <td className="cell-muted">{index + 1}</td>
                <td>{member.fullName}</td>
                <td><span className="badge badge-status-separated">{SEPARATION_TYPE_LABELS[member.separationType] || member.separationType}</span></td>
                <td className="cell-muted">{member.lastWorkingDay ? formatDate(member.lastWorkingDay) : '—'}</td>
                <td className="cell-muted">{member.separationReason || '—'}</td>
                <td className="cell-muted">
                  {member.rehireEligible === true ? 'Yes' : member.rehireEligible === false ? 'No' : '—'}
                </td>
                <td>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="row-icon-btn row-icon-btn-reactivate"
                      onClick={() => handleReactivate(member)}
                      aria-label={`Reactivate ${member.fullName}`}
                      title="Reactivate"
                    >
                      <RepeatIcon />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {separatedStaff.length === 0 && (
              <tr><td colSpan={7} className="cell-muted">No separated staff.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <Modal open={separationStaff !== null} onClose={() => setSeparationStaff(null)} title="Separate staff member">
        {separationStaff && (
          <form className="modal-form" onSubmit={handleSubmitSeparation}>
            <p>{separationStaff.fullName} ({separationStaff.position})</p>
            <div className="form-field">
              <label htmlFor="separation-type">Separation type</label>
              <select
                id="separation-type"
                value={separationForm.separationType}
                onChange={(e) => setSeparationForm({ ...separationForm, separationType: e.target.value })}
                disabled={separateMutation.isPending}
              >
                {Object.entries(SEPARATION_TYPE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="separation-last-working-day">Last working day</label>
              <DatePicker
                id="separation-last-working-day"
                value={separationForm.lastWorkingDay}
                onChange={(e) => setSeparationForm({ ...separationForm, lastWorkingDay: e.target.value })}
                disabled={separateMutation.isPending}
                required
              />
            </div>
            <div className="form-field">
              <label htmlFor="separation-reason">Reason (optional)</label>
              <input
                id="separation-reason"
                value={separationForm.separationReason}
                onChange={(e) => setSeparationForm({ ...separationForm, separationReason: e.target.value })}
                disabled={separateMutation.isPending}
              />
            </div>
            <label className="form-field-inline-label">
              <input
                type="checkbox"
                checked={separationForm.rehireEligible}
                onChange={(e) => setSeparationForm({ ...separationForm, rehireEligible: e.target.checked })}
                disabled={separateMutation.isPending}
              />
              Eligible for rehire
            </label>
            <div className="modal-actions">
              <button type="button" onClick={() => setSeparationStaff(null)} disabled={separateMutation.isPending}>Cancel</button>
              <button type="submit" disabled={separateMutation.isPending}>Save</button>
            </div>
            <div className="separation-info-card">
              <strong>What is a separation?</strong>
              In HR terms, separation is the formal end of someone&apos;s employment with the
              organization — whether they resign, are terminated, retire, or reach the end of a
              contract. It closes out their active employee record while preserving their history.
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
