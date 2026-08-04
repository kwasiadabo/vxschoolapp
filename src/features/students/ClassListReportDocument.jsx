import { formatDateTime } from '../../lib/formatDate';

export function ClassListReportDocument({
  classGroups, schoolName, logoSrc, scopeLabel,
}) {
  const totalStudents = classGroups.reduce((sum, g) => sum + g.students.length, 0);

  return (
    <div className="report-document">
      <div className="report-document-header">
        {logoSrc && <img src={logoSrc} alt="" className="report-document-logo" />}
        <div>
          <p className="report-document-school">{schoolName || 'School'}</p>
          <h3 className="report-document-title">Class List</h3>
          <p className="report-document-scope">{scopeLabel}</p>
        </div>
      </div>

      {classGroups.map((group) => (
        <div key={group.classId} className="table-scroll class-list-group">
          <h3>{group.levelName} — {group.className} <span className="cell-muted">({group.students.length})</span></h3>
          <table>
            <thead>
              <tr>
                <th className="cell-index">#</th>
                <th>Student</th>
                <th>Student #</th>
                <th>Gender</th>
              </tr>
            </thead>
            <tbody>
              {group.students.map((student, index) => (
                <tr key={student.id}>
                  <td className="cell-index">{index + 1}</td>
                  <td>{student.fullName}</td>
                  <td className="cell-muted">{student.studentNumber}</td>
                  <td className="cell-muted">{student.gender || '—'}</td>
                </tr>
              ))}
              {group.students.length === 0 && (
                <tr>
                  <td colSpan={4} className="cell-muted">No students in this class.</td>
                </tr>
              )}
            </tbody>
          </table>
          <p className="cell-muted class-list-group-total">Total: {group.students.length} student{group.students.length === 1 ? '' : 's'}</p>
        </div>
      ))}

      <div className="report-document-footer">
        <span>Generated {formatDateTime(new Date())}</span>
        <span>{classGroups.length} class{classGroups.length === 1 ? '' : 'es'} · {totalStudents} student{totalStudents === 1 ? '' : 's'}</span>
      </div>
    </div>
  );
}
