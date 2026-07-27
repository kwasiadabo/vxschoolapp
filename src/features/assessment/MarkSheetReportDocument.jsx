import { formatDateTime } from '../../lib/formatDate';

export function MarkSheetReportDocument({
  students, className, subjectName, termName, academicYearName, teacherName, schoolName, logoSrc,
}) {
  const scored = students.filter((s) => s.totalScore !== null);
  const average = scored.length > 0
    ? scored.reduce((sum, s) => sum + s.totalScore, 0) / scored.length
    : null;
  const highest = scored.length > 0 ? Math.max(...scored.map((s) => s.totalScore)) : null;

  return (
    <div className="report-document">
      <div className="report-document-header">
        {logoSrc && <img src={logoSrc} alt="" className="report-document-logo" />}
        <div>
          <p className="report-document-school">{schoolName || 'School'}</p>
          <h3 className="report-document-title">Mark Sheet</h3>
          <p className="report-document-scope">
            {[className, subjectName, termName, academicYearName].filter(Boolean).join('  ·  ')}
            {teacherName && <><br />Teacher: {teacherName}</>}
          </p>
        </div>
      </div>

      <div className="report-summary-grid">
        <div className="report-stat">
          <span className="report-stat-label">Students</span>
          <span className="report-stat-value">{students.length}</span>
        </div>
        <div className="report-stat">
          <span className="report-stat-label">Marked</span>
          <span className="report-stat-value">{scored.length}</span>
        </div>
        <div className="report-stat">
          <span className="report-stat-label">Class average</span>
          <span className="report-stat-value">{average === null ? '—' : average.toFixed(1)}</span>
        </div>
        <div className="report-stat">
          <span className="report-stat-label">Highest</span>
          <span className="report-stat-value">{highest === null ? '—' : highest.toFixed(1)}</span>
        </div>
      </div>

      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Pos.</th>
              <th>Student</th>
              <th>Student No.</th>
              <th className="cell-amount">Classwork (30)</th>
              <th className="cell-amount">Exam (70)</th>
              <th className="cell-amount">Total (100)</th>
            </tr>
          </thead>
          <tbody>
            {students.map((s, index) => (
              <tr key={s.id}>
                <td className="cell-muted">{index + 1}</td>
                <td>{s.position ?? '—'}</td>
                <td>{s.fullName}</td>
                <td>{s.studentNumber || '—'}</td>
                <td className="cell-amount">{s.classworkScaled === null ? '—' : s.classworkScaled.toFixed(1)}</td>
                <td className="cell-amount">{s.examScaled === null ? '—' : s.examScaled.toFixed(1)}</td>
                <td className="cell-amount">{s.totalScore === null ? '—' : s.totalScore.toFixed(1)}</td>
              </tr>
            ))}
            {students.length === 0 && (
              <tr>
                <td colSpan={7} className="cell-muted">No students in this class.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="report-document-footer">
        <span>Generated {formatDateTime(new Date())}</span>
        <span>Class average: {average === null ? '—' : average.toFixed(1)}</span>
      </div>
    </div>
  );
}
