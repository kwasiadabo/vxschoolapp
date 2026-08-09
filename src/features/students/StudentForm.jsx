import { PhotoCapture } from '../../components/PhotoCapture';
import { DatePicker } from '../../components/DatePicker';

export const emptyStudentForm = {
  firstName: '',
  middleName: '',
  lastName: '',
  gender: '',
  dateOfBirth: '',
  allergies: '',
  address: '',
  admissionDate: '',
  fatherName: '',
  fatherPhone: '',
  fatherEmail: '',
  motherName: '',
  motherPhone: '',
  motherEmail: '',
  emergencyContactName: '',
  emergencyContactPhone: '',
  emergencyContactRelationship: '',
  photoFile: null,
};

export function studentFormFromRecord(student) {
  return {
    firstName: student.firstName,
    middleName: student.middleName || '',
    lastName: student.lastName,
    gender: student.gender,
    dateOfBirth: student.dateOfBirth,
    allergies: student.allergies || '',
    address: student.address || '',
    admissionDate: student.admissionDate,
    fatherName: student.father?.fullName || '',
    fatherPhone: student.father?.phone || '',
    fatherEmail: student.father?.email || '',
    motherName: student.mother?.fullName || '',
    motherPhone: student.mother?.phone || '',
    motherEmail: student.mother?.email || '',
    emergencyContactName: student.emergencyContactName,
    emergencyContactPhone: student.emergencyContactPhone,
    emergencyContactRelationship: student.emergencyContactRelationship || '',
    photoFile: null,
  };
}

export function StudentForm({ form, onChange, disabled, existingPhotoUrl }) {
  const field = (key, patch) => onChange({ ...form, [key]: patch });

  return (
    <>
      <div className="form-field form-field-span-2">
        <label>Photo</label>
        <PhotoCapture
          photoFile={form.photoFile}
          existingPhotoUrl={existingPhotoUrl}
          onChange={(photoFile) => onChange({ ...form, photoFile })}
          disabled={disabled}
        />
      </div>

      <div className="form-field">
        <label htmlFor="student-firstName">First name</label>
        <input
          id="student-firstName"
          value={form.firstName}
          onChange={(e) => field('firstName', e.target.value)}
          disabled={disabled}
          required
        />
      </div>
      <div className="form-field">
        <label htmlFor="student-middleName">Middle name</label>
        <input
          id="student-middleName"
          value={form.middleName}
          onChange={(e) => field('middleName', e.target.value)}
          disabled={disabled}
        />
      </div>
      <div className="form-field">
        <label htmlFor="student-lastName">Last name</label>
        <input
          id="student-lastName"
          value={form.lastName}
          onChange={(e) => field('lastName', e.target.value)}
          disabled={disabled}
          required
        />
      </div>
      <div className="form-field">
        <label htmlFor="student-gender">Gender</label>
        <select
          id="student-gender"
          value={form.gender}
          onChange={(e) => field('gender', e.target.value)}
          disabled={disabled}
          required
        >
          <option value="" disabled>Select gender</option>
          <option value="MALE">Male</option>
          <option value="FEMALE">Female</option>
        </select>
      </div>
      <div className="form-field">
        <label htmlFor="student-dob">Date of birth</label>
        <DatePicker
          id="student-dob"
          value={form.dateOfBirth}
          onChange={(e) => field('dateOfBirth', e.target.value)}
          disabled={disabled}
          required
        />
      </div>
      <div className="form-field">
        <label htmlFor="student-admissionDate">Admission date</label>
        <DatePicker
          id="student-admissionDate"
          value={form.admissionDate}
          onChange={(e) => field('admissionDate', e.target.value)}
          disabled={disabled}
          required
        />
      </div>
      <div className="form-field form-field-span-2">
        <label htmlFor="student-allergies">Allergies</label>
        <input
          id="student-allergies"
          placeholder="e.g. Peanuts, penicillin — leave blank if none"
          value={form.allergies}
          onChange={(e) => field('allergies', e.target.value)}
          disabled={disabled}
        />
      </div>
      <div className="form-field form-field-span-2">
        <label htmlFor="student-address">Address</label>
        <input
          id="student-address"
          value={form.address}
          onChange={(e) => field('address', e.target.value)}
          disabled={disabled}
        />
      </div>

      <h4>Father</h4>
      <div className="form-field">
        <label htmlFor="student-fatherName">Name</label>
        <input
          id="student-fatherName"
          value={form.fatherName}
          onChange={(e) => field('fatherName', e.target.value)}
          disabled={disabled}
        />
      </div>
      <div className="form-field">
        <label htmlFor="student-fatherPhone">Phone</label>
        <input
          id="student-fatherPhone"
          type="tel"
          value={form.fatherPhone}
          onChange={(e) => field('fatherPhone', e.target.value)}
          disabled={disabled}
        />
      </div>
      <div className="form-field form-field-span-2">
        <label htmlFor="student-fatherEmail">Email</label>
        <input
          id="student-fatherEmail"
          type="email"
          value={form.fatherEmail}
          onChange={(e) => field('fatherEmail', e.target.value)}
          disabled={disabled}
        />
      </div>

      <h4>Mother</h4>
      <div className="form-field">
        <label htmlFor="student-motherName">Name</label>
        <input
          id="student-motherName"
          value={form.motherName}
          onChange={(e) => field('motherName', e.target.value)}
          disabled={disabled}
        />
      </div>
      <div className="form-field">
        <label htmlFor="student-motherPhone">Phone</label>
        <input
          id="student-motherPhone"
          type="tel"
          value={form.motherPhone}
          onChange={(e) => field('motherPhone', e.target.value)}
          disabled={disabled}
        />
      </div>
      <div className="form-field form-field-span-2">
        <label htmlFor="student-motherEmail">Email</label>
        <input
          id="student-motherEmail"
          type="email"
          value={form.motherEmail}
          onChange={(e) => field('motherEmail', e.target.value)}
          disabled={disabled}
        />
      </div>
      <p className="form-field-hint form-field-span-2">At least one parent's name and phone are required.</p>

      <h4>Emergency contact</h4>
      <div className="form-field">
        <label htmlFor="student-emergencyContactName">Name</label>
        <input
          id="student-emergencyContactName"
          value={form.emergencyContactName}
          onChange={(e) => field('emergencyContactName', e.target.value)}
          disabled={disabled}
          required
        />
      </div>
      <div className="form-field">
        <label htmlFor="student-emergencyContactPhone">Phone</label>
        <input
          id="student-emergencyContactPhone"
          type="tel"
          value={form.emergencyContactPhone}
          onChange={(e) => field('emergencyContactPhone', e.target.value)}
          disabled={disabled}
          required
        />
      </div>
      <div className="form-field form-field-span-2">
        <label htmlFor="student-emergencyContactRelationship">Relationship to student</label>
        <input
          id="student-emergencyContactRelationship"
          placeholder="e.g. Aunt, family friend"
          value={form.emergencyContactRelationship}
          onChange={(e) => field('emergencyContactRelationship', e.target.value)}
          disabled={disabled}
        />
      </div>
    </>
  );
}
