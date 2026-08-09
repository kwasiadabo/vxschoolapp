import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createStaffMember, fetchStaff, updateStaffMember } from './api';
import { formatDate } from '../../lib/formatDate';
import { Modal } from '../../components/Modal';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PageCard } from '../../components/PageCard';
import { ChevronIcon, StaffIcon, InfoIcon } from '../../app/AppLayout';
import { DatePicker } from '../../components/DatePicker';

function EyeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function PencilIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M15.7 4.3 19.7 8.3M4 20l.9-4L16.2 4.7a1.5 1.5 0 0 1 2.1 0l1 1a1.5 1.5 0 0 1 0 2.1L8 19l-4 1Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const POSITIONS = [
  'Headteacher',
  'Headmaster',
  'Assistant Headteacher',
  'Assistant Headmaster',
  'Teacher',
  'Administrator',
  'Accountant',
  'Secretary',
  'Librarian',
  'Store Keeper',
  'Cleaner',
  'Security',
  'Cook',
  'Driver',
  'Nurse',
  'Other',
];

// Bank of Ghana-licensed universal banks — a fixed list here rather than
// free text, same convention as POSITIONS above, with "Other" as the escape
// hatch for anything not listed.
const BANKS = [
  'Absa Bank Ghana',
  'Access Bank Ghana',
  'Agricultural Development Bank (ADB)',
  'Bank of Africa Ghana',
  'CalBank',
  'Consolidated Bank Ghana (CBG)',
  'Ecobank Ghana',
  'Fidelity Bank Ghana',
  'First Atlantic Bank',
  'FBNBank Ghana',
  'First National Bank Ghana',
  'GCB Bank',
  'Guaranty Trust Bank (GTBank) Ghana',
  'National Investment Bank (NIB)',
  'OmniBSIC Bank Ghana',
  'Prudential Bank',
  'Republic Bank Ghana',
  'Societe Generale Ghana',
  'Stanbic Bank Ghana',
  'Standard Chartered Bank Ghana',
  'United Bank for Africa (UBA) Ghana',
  'Universal Merchant Bank (UMB)',
  'Zenith Bank Ghana',
  'Other',
];

const STAFF_TYPE_LABELS = {
  TEACHING: 'Teaching',
  NON_TEACHING: 'Non-Teaching',
};

const STATUS_LABELS = {
  ACTIVE: 'Active',
  SEPARATED: 'Separated',
};

// staffType is implied, not a free choice, for these positions — mirrors
// backend/src/models/staff.js's Staff.TEACHING_POSITIONS (also enforced
// server-side in staff/service.js, this is just the matching UI behavior).
const TEACHING_POSITIONS = ['Headteacher', 'Headmaster', 'Assistant Headteacher', 'Assistant Headmaster', 'Teacher'];

const emptyForm = {
  fullName: '',
  phone: '',
  email: '',
  gender: '',
  dateOfBirth: '',
  dateHired: '',
  position: '',
  staffType: 'TEACHING',
  qualification: '',
  bankName: '',
  bankBranch: '',
  bankAccountNumber: '',
  bankAccountName: '',
  ssnitNumber: '',
  ghanaCardNumber: '',
};

const emptyFilters = {
  search: '', hiredFrom: '', hiredTo: '', status: 'all',
};

function StaffForm({ form, onChange, disabled }) {
  return (
    <>
      <div className="form-field">
        <label htmlFor="staff-fullName">Full name</label>
        <input
          id="staff-fullName"
          value={form.fullName}
          onChange={(e) => onChange({ ...form, fullName: e.target.value })}
          disabled={disabled}
          required
        />
      </div>
      <div className="form-field">
        <label htmlFor="staff-gender">Gender</label>
        <select
          id="staff-gender"
          value={form.gender}
          onChange={(e) => onChange({ ...form, gender: e.target.value })}
          disabled={disabled}
          required
        >
          <option value="" disabled>Select gender</option>
          <option value="MALE">Male</option>
          <option value="FEMALE">Female</option>
        </select>
      </div>
      <div className="form-field">
        <label htmlFor="staff-phone">Phone</label>
        <input
          id="staff-phone"
          type="tel"
          value={form.phone}
          onChange={(e) => onChange({ ...form, phone: e.target.value })}
          disabled={disabled}
          required
        />
      </div>
      <div className="form-field">
        <label htmlFor="staff-email">Email</label>
        <input
          id="staff-email"
          type="email"
          value={form.email}
          onChange={(e) => onChange({ ...form, email: e.target.value })}
          disabled={disabled}
        />
      </div>
      <div className="form-field">
        <label htmlFor="staff-dob">Date of birth</label>
        <DatePicker
          id="staff-dob"
          value={form.dateOfBirth}
          onChange={(e) => onChange({ ...form, dateOfBirth: e.target.value })}
          disabled={disabled}
          required
        />
      </div>
      <div className="form-field">
        <label htmlFor="staff-dateHired">Date hired</label>
        <DatePicker
          id="staff-dateHired"
          value={form.dateHired}
          onChange={(e) => onChange({ ...form, dateHired: e.target.value })}
          disabled={disabled}
          required
        />
      </div>
      <div className="form-field">
        <label htmlFor="staff-position">Position</label>
        <select
          id="staff-position"
          value={form.position}
          onChange={(e) => {
            const position = e.target.value;
            // Type of staff is implied by certain positions, not an
            // independent choice — see TEACHING_POSITIONS above.
            const staffType = TEACHING_POSITIONS.includes(position) ? 'TEACHING' : form.staffType;
            onChange({ ...form, position, staffType });
          }}
          disabled={disabled}
          required
        >
          <option value="" disabled>
            Select position
          </option>
          {POSITIONS.map((position) => (
            <option key={position} value={position}>
              {position}
            </option>
          ))}
        </select>
      </div>
      <div className="form-field">
        <label htmlFor="staff-type">Type of staff</label>
        <select
          id="staff-type"
          value={TEACHING_POSITIONS.includes(form.position) ? 'TEACHING' : form.staffType}
          onChange={(e) => onChange({ ...form, staffType: e.target.value })}
          disabled={disabled || TEACHING_POSITIONS.includes(form.position)}
        >
          <option value="TEACHING">Teaching</option>
          <option value="NON_TEACHING">Non-Teaching</option>
        </select>
      </div>
      <div className="form-field form-field-span-2">
        <label htmlFor="staff-qualification">Qualification</label>
        <input
          id="staff-qualification"
          placeholder="e.g. B.Ed Mathematics"
          value={form.qualification}
          onChange={(e) => onChange({ ...form, qualification: e.target.value })}
          disabled={disabled}
          required
        />
      </div>

      <h4 className="form-section-heading">
        <InfoIcon />
        Statutory identifiers
      </h4>
      <p className="form-field-hint form-section-hint">Optional — used on the SSNIT and PAYE payroll returns.</p>
      <div className="form-field">
        <label htmlFor="staff-ssnitNumber">SSNIT number</label>
        <input
          id="staff-ssnitNumber"
          value={form.ssnitNumber}
          onChange={(e) => onChange({ ...form, ssnitNumber: e.target.value })}
          disabled={disabled}
        />
      </div>
      <div className="form-field">
        <label htmlFor="staff-ghanaCardNumber">Ghana Card number / TIN</label>
        <input
          id="staff-ghanaCardNumber"
          value={form.ghanaCardNumber}
          onChange={(e) => onChange({ ...form, ghanaCardNumber: e.target.value })}
          disabled={disabled}
        />
      </div>

      <h4 className="form-section-heading">
        <InfoIcon />
        Bank details
      </h4>
      <p className="form-field-hint form-section-hint">Optional — used to generate the payroll salary advice.</p>
      <div className="form-field">
        <label htmlFor="staff-bankName">Bank name</label>
        <select
          id="staff-bankName"
          value={form.bankName}
          onChange={(e) => onChange({ ...form, bankName: e.target.value })}
          disabled={disabled}
        >
          <option value="">Select bank</option>
          {BANKS.map((bank) => (
            <option key={bank} value={bank}>
              {bank}
            </option>
          ))}
        </select>
      </div>
      <div className="form-field">
        <label htmlFor="staff-bankBranch">Branch</label>
        <input
          id="staff-bankBranch"
          value={form.bankBranch}
          onChange={(e) => onChange({ ...form, bankBranch: e.target.value })}
          disabled={disabled}
        />
      </div>
      <div className="form-field">
        <label htmlFor="staff-bankAccountNumber">Account number</label>
        <input
          id="staff-bankAccountNumber"
          value={form.bankAccountNumber}
          onChange={(e) => onChange({ ...form, bankAccountNumber: e.target.value })}
          disabled={disabled}
        />
      </div>
      <div className="form-field">
        <label htmlFor="staff-bankAccountName">Account name</label>
        <input
          id="staff-bankAccountName"
          placeholder="Defaults to staff full name"
          value={form.bankAccountName}
          onChange={(e) => onChange({ ...form, bankAccountName: e.target.value })}
          disabled={disabled}
        />
      </div>
    </>
  );
}

export function StaffPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const [modalMode, setModalMode] = useState(null); // null | 'create' | 'edit'
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [filters, setFilters] = useState(emptyFilters);
  const queryClient = useQueryClient();

  const { data: staff = [], isLoading } = useQuery({
    queryKey: ['staff'],
    queryFn: () => fetchStaff(),
  });

  const filteredStaff = useMemo(() => {
    const query = filters.search.trim().toLowerCase();
    return staff.filter((member) => {
      if (query) {
        const matchesName = member.fullName.toLowerCase().includes(query);
        const matchesPhone = (member.phone || '').toLowerCase().includes(query);
        if (!matchesName && !matchesPhone) return false;
      }
      if (filters.hiredFrom && member.dateHired < filters.hiredFrom) return false;
      if (filters.hiredTo && member.dateHired > filters.hiredTo) return false;
      if (filters.status !== 'all' && member.status !== filters.status) return false;
      return true;
    });
  }, [staff, filters]);

  const hasActiveFilters = filters.search || filters.hiredFrom || filters.hiredTo || filters.status !== 'all';

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['staff'] });
  const closeModal = () => setModalMode(null);

  const createMutation = useMutation({
    mutationFn: createStaffMember,
    onSuccess: () => {
      invalidate();
      closeModal();
      toast.success('Staff member added.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to add staff member.'));
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ staffId, payload }) => updateStaffMember(staffId, payload),
    onSuccess: () => {
      invalidate();
      closeModal();
      toast.success('Staff member updated.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to update staff member.'));
    },
  });

  const openCreateModal = () => {
    setForm(emptyForm);
    setModalMode('create');
  };

  const openEditModal = (member) => {
    setEditingId(member.id);
    setForm({
      fullName: member.fullName,
      phone: member.phone || '',
      email: member.email || '',
      gender: member.gender || '',
      dateOfBirth: member.dateOfBirth,
      dateHired: member.dateHired,
      position: member.position,
      staffType: member.staffType,
      qualification: member.qualification,
      bankName: member.bankName || '',
      bankBranch: member.bankBranch || '',
      bankAccountNumber: member.bankAccountNumber || '',
      bankAccountName: member.bankAccountName || '',
      ssnitNumber: member.ssnitNumber || '',
      ghanaCardNumber: member.ghanaCardNumber || '',
    });
    setModalMode('edit');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (modalMode === 'create') {
      createMutation.mutate(form);
    } else {
      updateMutation.mutate({ staffId: editingId, payload: form });
    }
  };

  const saving = createMutation.isPending || updateMutation.isPending;

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><StaffIcon /></span>
        <div className="page-header-text">
          <h2>Staff</h2>
          <p className="page-subhead">
            Every staff member at the school, teaching and non-teaching — add new hires, update their details, and
            manage their login access from here.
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

      <PageCard>
        <PageCard.Header>
          <div className="table-toolbar-stack table-toolbar-stack-spaced">
            <div className="table-toolbar">
              <input
                className="table-search"
                placeholder="Search by name or phone"
                value={filters.search}
                onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              />
              <label className="form-field-inline-label">
                Hired from
                <DatePicker
                  value={filters.hiredFrom}
                  onChange={(e) => setFilters({ ...filters, hiredFrom: e.target.value })}
                />
              </label>
              <label className="form-field-inline-label">
                Hired to
                <DatePicker
                  value={filters.hiredTo}
                  onChange={(e) => setFilters({ ...filters, hiredTo: e.target.value })}
                />
              </label>
              <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
                <option value="all">All statuses</option>
                {Object.entries(STATUS_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
              {hasActiveFilters && (
                <button type="button" onClick={() => setFilters(emptyFilters)}>Clear filters</button>
              )}
            </div>
            <div className="table-toolbar-actions">
              <button type="button" onClick={openCreateModal}>Add staff</button>
            </div>
          </div>
        </PageCard.Header>

        <PageCard.Body flush>
          {isLoading ? (
            <p style={{ padding: '24px' }}>Loading…</p>
          ) : (
            <div className="table-scroll">
              <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Name</th>
                <th>Phone</th>
                <th>Date hired</th>
                <th>Position</th>
                <th>Type</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filteredStaff.map((member, index) => (
                <tr key={member.id}>
                  <td className="cell-muted">{index + 1}</td>
                  <td>{member.fullName}</td>
                  <td className="cell-muted">{member.phone || '—'}</td>
                  <td className="cell-muted">{formatDate(member.dateHired)}</td>
                  <td>{member.position}</td>
                  <td>{STAFF_TYPE_LABELS[member.staffType] || member.staffType}</td>
                  <td>
                    <span className={`badge badge-status-${member.status.toLowerCase()}`}>
                      {STATUS_LABELS[member.status] || member.status}
                    </span>
                  </td>
                  <td>
                    <div className="row-actions">
                      <Link
                        to={`/admin/staff/${member.id}`}
                        className="row-icon-btn row-icon-btn-view"
                        aria-label={`View ${member.fullName}`}
                        title="View"
                      >
                        <EyeIcon />
                      </Link>
                      <button
                        type="button"
                        className="row-icon-btn row-icon-btn-edit"
                        onClick={() => openEditModal(member)}
                        aria-label={`Edit ${member.fullName}`}
                        title="Edit"
                      >
                        <PencilIcon />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredStaff.length === 0 && (
                <tr>
                  <td colSpan={8} className="cell-muted">No staff match these filters.</td>
                </tr>
              )}
            </tbody>
          </table>
            </div>
          )}
        </PageCard.Body>
      </PageCard>

      <Modal
        open={modalMode !== null}
        onClose={closeModal}
        title={modalMode === 'create' ? 'Add staff' : 'Edit staff'}
        xwide
      >
        <form className="modal-form modal-form-grid modal-form-grid-3" onSubmit={handleSubmit}>
          <StaffForm form={form} onChange={setForm} disabled={saving} />
          <div className="modal-actions">
            <button type="button" onClick={closeModal} disabled={saving}>Cancel</button>
            <button type="submit" disabled={saving}>
              {modalMode === 'create' ? 'Add staff' : 'Save changes'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
