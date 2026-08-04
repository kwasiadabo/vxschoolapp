import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchStaff, separateStaffMember, reactivateStaffMember } from './api';
import { formatDate } from '../../lib/formatDate';
import { Modal } from '../../components/Modal';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PersonExitIcon, RepeatIcon } from '../../app/AppLayout';

const SEPARATION_TYPE_LABELS = {
  RESIGNATION: 'Resignation',
  TERMINATION: 'Termination',
  RETIREMENT: 'Retirement',
  END_OF_CONTRACT: 'End of contract',
};

const emptySeparationForm = {
  separationType: 'RESIGNATION', separationReason: '', lastWorkingDay: '', rehireEligible: true,
};

export function SeparationsPage() {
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
    mutationFn: ({ staffId, payload }) => separateStaffMember(staffId, payload),
    onSuccess: () => {
      invalidate();
      setSeparationStaff(null);
      toast.success('Staff member separated.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to separate staff member.')),
  });

  const reactivateMutation = useMutation({
    mutationFn: reactivateStaffMember,
    onSuccess: () => {
      invalidate();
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
    reactivateMutation.mutate(member.id);
  };

  const handleSubmitSeparation = (e) => {
    e.preventDefault();
    separateMutation.mutate({ staffId: separationStaff.id, payload: separationForm });
  };

  return (
    <div>
      <div className="dashboard-hero">
        <div className="dashboard-hero-icon" aria-hidden="true">
          <PersonExitIcon />
        </div>
        <div className="dashboard-hero-body">
          <h2>Separations</h2>
          <p className="dashboard-subhead">
            Record a staff member&apos;s resignation, termination, retirement, or end of contract, and
            reactivate anyone who returns. Separated staff keep their history but drop off active rosters and
            payroll.
          </p>
        </div>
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
              <input
                id="separation-last-working-day"
                type="date"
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
          </form>
        )}
      </Modal>
    </div>
  );
}
