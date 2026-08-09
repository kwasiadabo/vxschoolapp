import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchSchools, provisionSchool, blockSchool, suspendSchool, deactivateSchool, reactivateSchool,
} from './api';
import { EditSchoolModal } from './EditSchoolModal';
import { AlertIcon } from '../auth/icons';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { BuildingsIcon, ChevronIcon } from '../../app/AppLayout';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SCHOOL_CODE_PATTERN = /^[A-Z0-9]{2,3}$/;
const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const ALLOWED_LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
// Mirrors backend/src/config/training.js — mandatory 3-day onboarding
// training, paid once, max 15 attendees.
const MAX_TRAINING_ATTENDEES = 15;
const TRAINING_COSTS_GHS = { IN_PERSON: 3700, ONLINE: 2500 };

const emptyForm = {
  name: '',
  code: '',
  address: '',
  phone: '',
  email: '',
  studentPopulation: '',
  smsSenderId: '',
  emailUser: '',
  emailAppPassword: '',
  adminEmail: '',
  adminPassword: '',
  trainingMode: '',
  trainingAttendeeCount: '',
};

function SchoolMarkIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3 2 8l10 5 10-5-10-5Z" fill="currentColor" fillOpacity="0.9" />
      <path
        d="M5 10.5V16c0 1.5 3 3 7 3s7-1.5 7-3v-5.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function logoSrc(logoUrl) {
  return logoUrl || null;
}

export function SchoolsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const [form, setForm] = useState(emptyForm);
  const [fieldErrors, setFieldErrors] = useState({});
  const [logoFile, setLogoFile] = useState(null);
  const [logoError, setLogoError] = useState(null);
  const [logoPreview, setLogoPreview] = useState(null);
  const fileInputRef = useRef(null);
  const nameRef = useRef(null);
  const codeRef = useRef(null);
  const studentPopulationRef = useRef(null);
  const trainingModeRef = useRef(null);
  const trainingAttendeeCountRef = useRef(null);
  const adminEmailRef = useRef(null);
  const adminPasswordRef = useRef(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!logoFile) {
      setLogoPreview(null);
      return undefined;
    }
    const url = URL.createObjectURL(logoFile);
    setLogoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [logoFile]);

  const { data: schools = [], isLoading } = useQuery({
    queryKey: ['platform', 'schools'],
    queryFn: fetchSchools,
  });

  const [tableSearch, setTableSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [editingSchool, setEditingSchool] = useState(null);

  const filteredSchools = useMemo(() => {
    const query = tableSearch.trim().toLowerCase();
    return schools.filter((school) => {
      if (query) {
        const matchesName = school.name.toLowerCase().includes(query);
        const matchesCode = school.code.toLowerCase().includes(query);
        if (!matchesName && !matchesCode) return false;
      }
      if (statusFilter !== 'all' && school.status !== statusFilter) return false;
      return true;
    });
  }, [schools, tableSearch, statusFilter]);

  const hasActiveTableFilters = tableSearch || statusFilter !== 'all';

  const resetForm = () => {
    setForm(emptyForm);
    setFieldErrors({});
    setLogoFile(null);
    setLogoError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const createMutation = useMutation({
    mutationFn: provisionSchool,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['platform', 'schools'] });
      resetForm();
      toast.success('School provisioned.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to provision school.'));
    },
  });

  const tenantActionMutation = useMutation({
    mutationFn: ({ schoolId, action }) => {
      const fn = { block: blockSchool, suspend: suspendSchool, deactivate: deactivateSchool, reactivate: reactivateSchool }[action];
      return fn(schoolId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['platform', 'schools'] });
      toast.success('School status updated.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to update school status.'));
    },
  });

  const validators = {
    name: (v) => (!v.trim() ? 'School name is required.' : null),
    code: (v) => {
      if (!v.trim()) return 'Code is required.';
      if (!SCHOOL_CODE_PATTERN.test(v.trim().toUpperCase())) return '2-3 letters/digits, e.g. "UG".';
      return null;
    },
    email: (v) => (v.trim() && !EMAIL_PATTERN.test(v) ? 'Enter a valid email address.' : null),
    adminEmail: (v) => {
      if (!v.trim()) return 'Admin email is required.';
      if (!EMAIL_PATTERN.test(v)) return 'Enter a valid email address.';
      return null;
    },
    adminPassword: (v) => {
      if (!v) return 'Admin password is required.';
      if (v.length < 8) return 'Password must be at least 8 characters.';
      return null;
    },
    studentPopulation: (v) => {
      if (!v || Number(v) < 1) return 'Enter the current number of students.';
      return null;
    },
    trainingMode: (v) => (!v ? 'Choose in-person or online training.' : null),
    trainingAttendeeCount: (v) => {
      if (!v || Number(v) < 1) return 'Enter the number of attendees.';
      if (Number(v) > MAX_TRAINING_ATTENDEES) return `Maximum ${MAX_TRAINING_ATTENDEES} attendees.`;
      return null;
    },
  };

  const handleBlur = (field) => () => {
    const validate = validators[field];
    if (!validate) return;
    setFieldErrors((prev) => ({ ...prev, [field]: validate(form[field]) }));
  };

  const handleLogoChange = (e) => {
    const file = e.target.files?.[0] || null;
    setLogoError(null);
    if (!file) {
      setLogoFile(null);
      return;
    }
    if (!ALLOWED_LOGO_TYPES.includes(file.type)) {
      setLogoError('Logo must be a PNG, JPEG, WebP, or SVG image.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      setLogoError('Logo must be 2MB or smaller.');
      e.target.value = '';
      return;
    }
    setLogoFile(file);
  };

  const focusRefs = {
    name: nameRef,
    code: codeRef,
    studentPopulation: studentPopulationRef,
    trainingMode: trainingModeRef,
    trainingAttendeeCount: trainingAttendeeCountRef,
    adminEmail: adminEmailRef,
    adminPassword: adminPasswordRef,
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    const nextErrors = {};
    Object.entries(validators).forEach(([field, validate]) => {
      const message = validate(form[field]);
      if (message) nextErrors[field] = message;
    });
    setFieldErrors(nextErrors);

    const firstInvalid = ['name', 'code', 'studentPopulation', 'trainingMode', 'trainingAttendeeCount', 'adminEmail', 'adminPassword'].find((f) => nextErrors[f]);
    if (firstInvalid) {
      focusRefs[firstInvalid]?.current?.focus();
      return;
    }
    if (nextErrors.email) return;

    createMutation.mutate({ ...form, logoFile });
  };

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><BuildingsIcon /></span>
        <div className="page-header-text">
          <h2>Schools</h2>
          <p className="page-subhead">
            Every school running on the platform — provision a new one below, or manage an existing
            school&apos;s status: suspend, deactivate, block, or reactivate it.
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

      <div className="provision-card">
        <form className="provision-form" onSubmit={handleSubmit} noValidate>
          <fieldset>
            <legend>School details</legend>
            <div className="provision-grid">
              <div className="form-field">
                <label htmlFor="name">School name *</label>
                <input
                  id="name"
                  ref={nameRef}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  onBlur={handleBlur('name')}
                  aria-invalid={Boolean(fieldErrors.name)}
                  aria-describedby={fieldErrors.name ? 'name-error' : undefined}
                  disabled={createMutation.isPending}
                />
                {fieldErrors.name && (
                  <span className="auth-field-error" id="name-error" role="alert">
                    <AlertIcon />
                    {fieldErrors.name}
                  </span>
                )}
              </div>

              <div className="form-field">
                <label htmlFor="code">Code *</label>
                <input
                  id="code"
                  ref={codeRef}
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  onBlur={handleBlur('code')}
                  maxLength={3}
                  aria-invalid={Boolean(fieldErrors.code)}
                  aria-describedby={fieldErrors.code ? 'code-error' : 'code-hint'}
                  disabled={createMutation.isPending}
                />
                {fieldErrors.code ? (
                  <span className="auth-field-error" id="code-error" role="alert">
                    <AlertIcon />
                    {fieldErrors.code}
                  </span>
                ) : (
                  <p className="form-field-hint" id="code-hint">2-3 letters/digits — prefixes every student number.</p>
                )}
              </div>

              <div className="form-field">
                <label htmlFor="studentPopulation">Current student population *</label>
                <input
                  id="studentPopulation"
                  ref={studentPopulationRef}
                  type="number"
                  min={1}
                  value={form.studentPopulation}
                  onChange={(e) => setForm({ ...form, studentPopulation: e.target.value })}
                  onBlur={handleBlur('studentPopulation')}
                  aria-invalid={Boolean(fieldErrors.studentPopulation)}
                  aria-describedby={fieldErrors.studentPopulation ? 'studentPopulation-error' : 'studentPopulation-hint'}
                  disabled={createMutation.isPending}
                />
                {fieldErrors.studentPopulation ? (
                  <span className="auth-field-error" id="studentPopulation-error" role="alert">
                    <AlertIcon />
                    {fieldErrors.studentPopulation}
                  </span>
                ) : (
                  <p className="form-field-hint" id="studentPopulation-hint">Determines the pricing tier for this school&apos;s first billing cycle.</p>
                )}
              </div>

              <div className="form-field span-2">
                <label htmlFor="address">Address / Location</label>
                <input
                  id="address"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  disabled={createMutation.isPending}
                />
              </div>

              <div className="form-field">
                <label htmlFor="phone">Phone</label>
                <input
                  id="phone"
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  disabled={createMutation.isPending}
                />
              </div>

              <div className="form-field">
                <label htmlFor="email">Email</label>
                <input
                  id="email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  onBlur={handleBlur('email')}
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? 'contact-email-error' : undefined}
                  disabled={createMutation.isPending}
                />
                {fieldErrors.email && (
                  <span className="auth-field-error" id="contact-email-error" role="alert">
                    <AlertIcon />
                    {fieldErrors.email}
                  </span>
                )}
              </div>

              <div className="form-field span-2">
                <label htmlFor="logo">Logo</label>
                <div className="logo-upload">
                  <span className="logo-preview">
                    {logoPreview ? <img src={logoPreview} alt="" /> : <SchoolMarkIcon />}
                  </span>
                  <div className="logo-upload-controls">
                    <input
                      id="logo"
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      onChange={handleLogoChange}
                      disabled={createMutation.isPending}
                      aria-describedby={logoError ? 'logo-error' : 'logo-hint'}
                    />
                    {logoError ? (
                      <span className="auth-field-error" id="logo-error" role="alert">
                        <AlertIcon />
                        {logoError}
                      </span>
                    ) : (
                      <p className="form-field-hint" id="logo-hint">
                        PNG, JPEG, WebP, or SVG. Up to 2MB.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </fieldset>

          <fieldset>
            <legend>Messaging (optional)</legend>
            <p className="form-field-hint" style={{ margin: '-0.25rem 0 0.75rem' }}>
              Lets this school send SMS/email under its own identity. Can be left blank and configured later by the
              school from Settings.
            </p>
            <div className="provision-grid">
              <div className="form-field">
                <label htmlFor="smsSenderId">SMS Sender ID</label>
                <input
                  id="smsSenderId"
                  value={form.smsSenderId}
                  onChange={(e) => setForm({ ...form, smsSenderId: e.target.value })}
                  maxLength={20}
                  disabled={createMutation.isPending}
                />
              </div>
              <div className="form-field">
                <label htmlFor="emailUser">Gmail address</label>
                <input
                  id="emailUser"
                  type="email"
                  value={form.emailUser}
                  onChange={(e) => setForm({ ...form, emailUser: e.target.value })}
                  disabled={createMutation.isPending}
                />
              </div>
              <div className="form-field span-2">
                <label htmlFor="emailAppPassword">Gmail App Password</label>
                <input
                  id="emailAppPassword"
                  type="password"
                  autoComplete="new-password"
                  value={form.emailAppPassword}
                  onChange={(e) => setForm({ ...form, emailAppPassword: e.target.value })}
                  disabled={createMutation.isPending}
                />
              </div>
            </div>
          </fieldset>

          <fieldset>
            <legend>Mandatory onboarding training</legend>
            <p className="form-field-hint" style={{ margin: '-0.25rem 0 0.75rem' }}>
              A 3-day training, up to 15 attendees, paid once. In-Person costs GH₵ {TRAINING_COSTS_GHS.IN_PERSON.toLocaleString()};
              Online costs GH₵ {TRAINING_COSTS_GHS.ONLINE.toLocaleString()}.
            </p>
            <div className="provision-grid">
              <div className="form-field">
                <span id="trainingMode-label">Training mode *</span>
                <div className="radio-group" role="radiogroup" aria-labelledby="trainingMode-label">
                  <label>
                    <input
                      type="radio"
                      name="trainingMode"
                      ref={trainingModeRef}
                      value="IN_PERSON"
                      checked={form.trainingMode === 'IN_PERSON'}
                      onChange={(e) => setForm({ ...form, trainingMode: e.target.value })}
                      onBlur={handleBlur('trainingMode')}
                      disabled={createMutation.isPending}
                    />
                    In-Person (GH₵ {TRAINING_COSTS_GHS.IN_PERSON.toLocaleString()})
                  </label>
                  <label>
                    <input
                      type="radio"
                      name="trainingMode"
                      value="ONLINE"
                      checked={form.trainingMode === 'ONLINE'}
                      onChange={(e) => setForm({ ...form, trainingMode: e.target.value })}
                      onBlur={handleBlur('trainingMode')}
                      disabled={createMutation.isPending}
                    />
                    Online (GH₵ {TRAINING_COSTS_GHS.ONLINE.toLocaleString()})
                  </label>
                </div>
                {fieldErrors.trainingMode && (
                  <span className="auth-field-error" role="alert">
                    <AlertIcon />
                    {fieldErrors.trainingMode}
                  </span>
                )}
              </div>

              <div className="form-field">
                <label htmlFor="trainingAttendeeCount">Number of attendees *</label>
                <input
                  id="trainingAttendeeCount"
                  ref={trainingAttendeeCountRef}
                  type="number"
                  min={1}
                  max={MAX_TRAINING_ATTENDEES}
                  value={form.trainingAttendeeCount}
                  onChange={(e) => setForm({ ...form, trainingAttendeeCount: e.target.value })}
                  onBlur={handleBlur('trainingAttendeeCount')}
                  aria-invalid={Boolean(fieldErrors.trainingAttendeeCount)}
                  aria-describedby={fieldErrors.trainingAttendeeCount ? 'trainingAttendeeCount-error' : 'trainingAttendeeCount-hint'}
                  disabled={createMutation.isPending}
                />
                {fieldErrors.trainingAttendeeCount ? (
                  <span className="auth-field-error" id="trainingAttendeeCount-error" role="alert">
                    <AlertIcon />
                    {fieldErrors.trainingAttendeeCount}
                  </span>
                ) : (
                  <p className="form-field-hint" id="trainingAttendeeCount-hint">Maximum {MAX_TRAINING_ATTENDEES}.</p>
                )}
              </div>
            </div>
          </fieldset>

          <fieldset>
            <legend>School admin account</legend>
            <div className="provision-grid">
              <div className="form-field span-2">
                <label htmlFor="adminEmail">Admin email *</label>
                <input
                  id="adminEmail"
                  ref={adminEmailRef}
                  type="email"
                  value={form.adminEmail}
                  onChange={(e) => setForm({ ...form, adminEmail: e.target.value })}
                  onBlur={handleBlur('adminEmail')}
                  aria-invalid={Boolean(fieldErrors.adminEmail)}
                  aria-describedby={fieldErrors.adminEmail ? 'admin-email-error' : undefined}
                  disabled={createMutation.isPending}
                />
                {fieldErrors.adminEmail && (
                  <span className="auth-field-error" id="admin-email-error" role="alert">
                    <AlertIcon />
                    {fieldErrors.adminEmail}
                  </span>
                )}
              </div>

              <div className="form-field span-2">
                <label htmlFor="adminPassword">Admin password *</label>
                <input
                  id="adminPassword"
                  ref={adminPasswordRef}
                  type="password"
                  autoComplete="new-password"
                  value={form.adminPassword}
                  onChange={(e) => setForm({ ...form, adminPassword: e.target.value })}
                  onBlur={handleBlur('adminPassword')}
                  aria-invalid={Boolean(fieldErrors.adminPassword)}
                  aria-describedby={fieldErrors.adminPassword ? 'admin-password-error' : 'admin-password-hint'}
                  disabled={createMutation.isPending}
                />
                {fieldErrors.adminPassword ? (
                  <span className="auth-field-error" id="admin-password-error" role="alert">
                    <AlertIcon />
                    {fieldErrors.adminPassword}
                  </span>
                ) : (
                  <p className="form-field-hint" id="admin-password-hint">
                    At least 8 characters.
                  </p>
                )}
              </div>
            </div>
          </fieldset>

          <div className="provision-actions">
            <button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending && <span className="auth-spinner" aria-hidden="true" />}
              {createMutation.isPending ? 'Provisioning…' : 'Provision school'}
            </button>
          </div>
        </form>
      </div>

      <div className="table-toolbar">
        <input
          className="table-search"
          placeholder="Search by name or code"
          value={tableSearch}
          onChange={(e) => setTableSearch(e.target.value)}
        />
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">All statuses</option>
          <option value="pending">pending</option>
          <option value="trial">trial</option>
          <option value="active">active</option>
          <option value="suspended">suspended</option>
        </select>
        {hasActiveTableFilters && (
          <button type="button" onClick={() => { setTableSearch(''); setStatusFilter('all'); }}>
            Clear filters
          </button>
        )}
      </div>

      {isLoading ? (
        <p>Loading…</p>
      ) : (
        <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th></th>
              <th>Name</th>
              <th>Code</th>
              <th>Location</th>
              <th>Phone</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {filteredSchools.map((school, index) => (
              <tr key={school.id}>
                <td className="cell-muted">{index + 1}</td>
                <td>
                  <span className="table-logo">
                    {school.logoUrl ? (
                      <img src={logoSrc(school.logoUrl)} alt="" />
                    ) : (
                      <SchoolMarkIcon />
                    )}
                  </span>
                </td>
                <td>{school.name}</td>
                <td>{school.code}</td>
                <td className="cell-muted">{school.address || '—'}</td>
                <td className="cell-muted">{school.phone || '—'}</td>
                <td>
                  {school.status}
                  {school.status === 'suspended' && school.statusReason && (
                    <span className="cell-muted"> ({school.statusReason})</span>
                  )}
                </td>
                <td>
                  <div className="tenant-action-buttons">
                    <button type="button" onClick={() => setEditingSchool(school)}>
                      Edit
                    </button>
                    {school.status === 'suspended' ? (
                      <button
                        type="button"
                        disabled={
                          tenantActionMutation.isPending
                          || (school.statusReason === 'non_payment_auto'
                            && school.subscriptionExpiresAt
                            && new Date(school.subscriptionExpiresAt).getTime() <= Date.now())
                        }
                        onClick={() => tenantActionMutation.mutate({ schoolId: school.id, action: 'reactivate' })}
                        title={
                          school.statusReason === 'non_payment_auto'
                            ? 'This school must renew its subscription to reactivate.'
                            : undefined
                        }
                      >
                        Reactivate
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={tenantActionMutation.isPending}
                          onClick={() => tenantActionMutation.mutate({ schoolId: school.id, action: 'suspend' })}
                        >
                          Suspend
                        </button>
                        <button
                          type="button"
                          disabled={tenantActionMutation.isPending}
                          onClick={() => tenantActionMutation.mutate({ schoolId: school.id, action: 'deactivate' })}
                        >
                          Deactivate
                        </button>
                        <button
                          type="button"
                          disabled={tenantActionMutation.isPending}
                          onClick={() => tenantActionMutation.mutate({ schoolId: school.id, action: 'block' })}
                        >
                          Block
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {filteredSchools.length === 0 && (
              <tr>
                <td colSpan={8} className="cell-muted">No schools match these filters.</td>
              </tr>
            )}
          </tbody>
        </table>
        </div>
      )}

      <EditSchoolModal school={editingSchool} onClose={() => setEditingSchool(null)} />
    </div>
  );
}
