import { formatDate, formatDateTime } from '../../lib/formatDate';

const STATUS_LABELS = {
  ACTIVE: 'Active', TRANSFERRED: 'Transferred', WITHDRAWN: 'Withdrawn', GRADUATED: 'Graduated',
};
const ADMISSION_STAGE_LABELS = {
  ENROLLED: 'Enrolled', CLASS_ASSIGNED: 'Admitted', ADMITTED: 'Fully admitted',
};

export function EnrollmentReportDocument({
  students, schoolName, logoSrc, from, to,
}) {
  return (
    <div className="report-document">
      <div className="report-document-header">
        {logoSrc && <img src={logoSrc} alt="" className="report-document-logo" />}
        <div>
          <p className="report-document-school">{schoolName || 'School'}</p>
          <h3 className="report-document-title">Enrollment Report</h3>
          <p className="report-document-scope">
            Admission date {formatDate(from)} – {formatDate(to)}
          </p>
        </div>
      </div>

      <div className="report-summary-grid">
        <div className="report-stat">
          <span className="report-stat-label">Students</span>
          <span className="report-stat-value">{students.length}</span>
        </div>
      </div>

      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th className="cell-index">#</th>
              <th>Student #</th>
              <th>Name</th>
              <th>Gender</th>
              <th>DoB</th>
              <th>Admission date</th>
              <th>Admission stage</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {students.map((student, index) => (
              <tr key={student.id}>
                <td className="cell-index">{index + 1}</td>
                <td>{student.studentNumber}</td>
                <td>{student.fullName}</td>
                <td>{student.gender === 'MALE' ? 'Male' : 'Female'}</td>
                <td>{formatDate(student.dateOfBirth)}</td>
                <td>{formatDate(student.admissionDate)}</td>
                <td>{ADMISSION_STAGE_LABELS[student.admissionStage]}</td>
                <td>{STATUS_LABELS[student.status]}</td>
              </tr>
            ))}
            {students.length === 0 && (
              <tr>
                <td colSpan={8} className="cell-muted">No students enrolled in this date range.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="report-document-footer">
        <span>Generated {formatDateTime(new Date())}</span>
        <span>{students.length} student{students.length === 1 ? '' : 's'}</span>
      </div>
    </div>
  );
}
