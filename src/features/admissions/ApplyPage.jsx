import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { submitPublicApplication } from './api';
import { fetchPublicSchool } from '../tenantSite/api';
import { PhotoCapture } from '../../components/PhotoCapture';
import { DatePicker } from '../../components/DatePicker';
import { ThemeToggle } from '../../app/ThemeToggle';
import { SchoolMarkIcon, AlertIcon } from '../auth/icons';
import { getErrorMessage } from '../../lib/errorMessage';

const emptyForm = {
  firstName: '',
  middleName: '',
  lastName: '',
  gender: '',
  dateOfBirth: '',
  allergies: '',
  address: '',
  fatherName: '',
  fatherPhone: '',
  fatherEmail: '',
  motherName: '',
  motherPhone: '',
  motherEmail: '',
  emergencyContactName: '',
  emergencyContactPhone: '',
  emergencyContactRelationship: '',
  applicantSelfPhone: '',
  applicantSelfEmail: '',
  desiredClassLabel: '',
  applicationNotes: '',
  photoFile: null,
};

// Public, unauthenticated admission-application form — what a school's
// "Apply Now" CTA (TenantSitePage) links to. Submits straight into the
// applicant pipeline (see backend/modules/admissions); a staff member
// reviews it later in ApplicantsQueuePage. Reuses onboarding's
// .provision-form/.provision-grid layout — the closest existing precedent
// for a public, unauthenticated, many-fielded form.
export function ApplyPage() {
  const { schoolCode } = useParams();
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState(null);
  const [submittedNumber, setSubmittedNumber] = useState(null);

  const { data: school, isLoading: schoolLoading } = useQuery({
    queryKey: ['public-school', schoolCode],
    queryFn: () => fetchPublicSchool(schoolCode),
    retry: false,
  });

  const field = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const submitMutation = useMutation({
    mutationFn: () => submitPublicApplication(schoolCode, form),
    onSuccess: (data) => {
      setError(null);
      setSubmittedNumber(data.studentNumber);
    },
    onError: (err) => setError(getErrorMessage(err, 'We could not submit this application. Please check the form and try again.')),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    submitMutation.mutate();
  };

  if (schoolLoading) {
    return <div className="verify-page"><div className="verify-card"><p className="cell-muted">Loading…</p></div></div>;
  }

  if (!school) {
    return (
      <div className="verify-page">
        <div className="verify-card">
          <span className="verify-badge verify-badge-fail" aria-hidden="true">✕</span>
          <h2>We couldn&apos;t find that school</h2>
          <p className="cell-muted">There&apos;s no admissions page for &ldquo;{schoolCode}&rdquo;.</p>
          <Link to="/" className="landing-btn landing-btn-primary">Go to VX School</Link>
        </div>
      </div>
    );
  }

  if (submittedNumber) {
    return (
      <div className="verify-page">
        <div className="verify-card">
          {school.logoUrl && <img src={school.logoUrl} alt="" className="verify-logo" />}
          <span className="verify-badge verify-badge-ok" aria-hidden="true">✓</span>
          <h2>Application submitted</h2>
          <p className="cell-muted">
            Thank you for applying to {school.name}. Your application reference is <strong>{submittedNumber}</strong>.
            The school will contact you once it has been reviewed.
          </p>
          <Link to={`/s/${schoolCode}`} className="landing-btn landing-btn-primary">Back to {school.name}</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="onboarding-page">
      <ThemeToggle fixed />
      <div className="onboarding-card">
        <div className="onboarding-header">
          <span className="auth-crest">
            {school.logoUrl ? <img src={school.logoUrl} alt="" /> : <SchoolMarkIcon />}
          </span>
          <h1>Apply to {school.name}</h1>
          <p>Fill in the pupil&apos;s details below — the school will review and contact you.</p>
        </div>

        <div className="provision-card">
          {error && (
            <p className="form-error" role="alert" aria-live="assertive">
              <AlertIcon />
              {error}
            </p>
          )}

          <form className="provision-form" onSubmit={handleSubmit} noValidate>
            <fieldset>
              <legend>Pupil details</legend>
              <div className="provision-grid">
                <div className="form-field span-2">
                  <label>Photo (optional)</label>
                  <PhotoCapture
                    photoFile={form.photoFile}
                    onChange={(photoFile) => setForm({ ...form, photoFile })}
                    disabled={submitMutation.isPending}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="apply-firstName">First name *</label>
                  <input id="apply-firstName" value={form.firstName} onChange={field('firstName')} disabled={submitMutation.isPending} required />
                </div>
                <div className="form-field">
                  <label htmlFor="apply-middleName">Middle name</label>
                  <input id="apply-middleName" value={form.middleName} onChange={field('middleName')} disabled={submitMutation.isPending} />
                </div>
                <div className="form-field">
                  <label htmlFor="apply-lastName">Last name *</label>
                  <input id="apply-lastName" value={form.lastName} onChange={field('lastName')} disabled={submitMutation.isPending} required />
                </div>
                <div className="form-field">
                  <label htmlFor="apply-gender">Gender *</label>
                  <select id="apply-gender" value={form.gender} onChange={field('gender')} disabled={submitMutation.isPending} required>
                    <option value="" disabled>Select gender</option>
                    <option value="MALE">Male</option>
                    <option value="FEMALE">Female</option>
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="apply-dob">Date of birth *</label>
                  <DatePicker id="apply-dob" value={form.dateOfBirth} onChange={field('dateOfBirth')} disabled={submitMutation.isPending} required />
                </div>
                <div className="form-field">
                  <label htmlFor="apply-desiredClass">Class applying for</label>
                  <input
                    id="apply-desiredClass"
                    placeholder="e.g. KG 1, Basic 4"
                    value={form.desiredClassLabel}
                    onChange={field('desiredClassLabel')}
                    disabled={submitMutation.isPending}
                  />
                </div>
                <div className="form-field span-2">
                  <label htmlFor="apply-allergies">Allergies</label>
                  <input
                    id="apply-allergies"
                    placeholder="e.g. Peanuts, penicillin — leave blank if none"
                    value={form.allergies}
                    onChange={field('allergies')}
                    disabled={submitMutation.isPending}
                  />
                </div>
                <div className="form-field span-2">
                  <label htmlFor="apply-address">Address</label>
                  <input id="apply-address" value={form.address} onChange={field('address')} disabled={submitMutation.isPending} />
                </div>
              </div>
            </fieldset>

            <fieldset>
              <legend>Father</legend>
              <div className="provision-grid">
                <div className="form-field">
                  <label htmlFor="apply-fatherName">Name</label>
                  <input id="apply-fatherName" value={form.fatherName} onChange={field('fatherName')} disabled={submitMutation.isPending} />
                </div>
                <div className="form-field">
                  <label htmlFor="apply-fatherPhone">Phone</label>
                  <input id="apply-fatherPhone" type="tel" value={form.fatherPhone} onChange={field('fatherPhone')} disabled={submitMutation.isPending} />
                </div>
                <div className="form-field span-2">
                  <label htmlFor="apply-fatherEmail">Email</label>
                  <input id="apply-fatherEmail" type="email" value={form.fatherEmail} onChange={field('fatherEmail')} disabled={submitMutation.isPending} />
                </div>
              </div>
            </fieldset>

            <fieldset>
              <legend>Mother</legend>
              <div className="provision-grid">
                <div className="form-field">
                  <label htmlFor="apply-motherName">Name</label>
                  <input id="apply-motherName" value={form.motherName} onChange={field('motherName')} disabled={submitMutation.isPending} />
                </div>
                <div className="form-field">
                  <label htmlFor="apply-motherPhone">Phone</label>
                  <input id="apply-motherPhone" type="tel" value={form.motherPhone} onChange={field('motherPhone')} disabled={submitMutation.isPending} />
                </div>
                <div className="form-field span-2">
                  <label htmlFor="apply-motherEmail">Email</label>
                  <input id="apply-motherEmail" type="email" value={form.motherEmail} onChange={field('motherEmail')} disabled={submitMutation.isPending} />
                </div>
                <p className="form-field-hint span-2">At least one parent&apos;s name and phone are required.</p>
              </div>
            </fieldset>

            <fieldset>
              <legend>Emergency contact</legend>
              <div className="provision-grid">
                <div className="form-field">
                  <label htmlFor="apply-emergencyContactName">Name *</label>
                  <input
                    id="apply-emergencyContactName"
                    value={form.emergencyContactName}
                    onChange={field('emergencyContactName')}
                    disabled={submitMutation.isPending}
                    required
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="apply-emergencyContactPhone">Phone *</label>
                  <input
                    id="apply-emergencyContactPhone"
                    type="tel"
                    value={form.emergencyContactPhone}
                    onChange={field('emergencyContactPhone')}
                    disabled={submitMutation.isPending}
                    required
                  />
                </div>
                <div className="form-field span-2">
                  <label htmlFor="apply-emergencyContactRelationship">Relationship to pupil</label>
                  <input
                    id="apply-emergencyContactRelationship"
                    placeholder="e.g. Aunt, family friend"
                    value={form.emergencyContactRelationship}
                    onChange={field('emergencyContactRelationship')}
                    disabled={submitMutation.isPending}
                  />
                </div>
              </div>
            </fieldset>

            <fieldset>
              <legend>Your contact (optional)</legend>
              <div className="provision-grid">
                <div className="form-field">
                  <label htmlFor="apply-selfPhone">Phone</label>
                  <input id="apply-selfPhone" type="tel" value={form.applicantSelfPhone} onChange={field('applicantSelfPhone')} disabled={submitMutation.isPending} />
                </div>
                <div className="form-field">
                  <label htmlFor="apply-selfEmail">Email</label>
                  <input id="apply-selfEmail" type="email" value={form.applicantSelfEmail} onChange={field('applicantSelfEmail')} disabled={submitMutation.isPending} />
                </div>
                <div className="form-field span-2">
                  <label htmlFor="apply-notes">Anything else the school should know?</label>
                  <textarea
                    id="apply-notes"
                    rows={3}
                    value={form.applicationNotes}
                    onChange={field('applicationNotes')}
                    disabled={submitMutation.isPending}
                  />
                </div>
              </div>
            </fieldset>

            <button type="submit" className="auth-submit" disabled={submitMutation.isPending}>
              {submitMutation.isPending ? 'Submitting…' : 'Submit application'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
