import { formatDateOrDash, formatDateTime } from '../../lib/formatDate';

const PROMOTION_LABELS = {
  PROMOTED: 'Promoted',
  REPEATED: 'Repeated',
  NOT_APPLICABLE: 'Not applicable',
};

export function ReportCardDocument({
  reportCard, schoolName, schoolLogoUrl, schoolAddress, schoolPhone,
  className, termName, academicYearName, caWeight, examWeight, promotedToClassName,
}) {
  if (!reportCard) return null;

  const {
    student, subjects, activityDomains, isEarlyYears, attendance, position, classSize, aggregateScore,
    conduct, interest, classTeacherRemark, headteacherRemark, promotionStatus, nextTermStartDate, status,
  } = reportCard;

  const caLabel = `${Math.round((caWeight ?? 0.3) * 100)}%`;
  const examLabel = `${Math.round((examWeight ?? 0.7) * 100)}%`;

  return (
    <div className="report-document">
      <div className="report-document-header">
        {schoolLogoUrl && <img src={schoolLogoUrl} alt="" className="report-document-logo" />}
        <div>
          <p className="report-document-school">{schoolName || 'School'}</p>
          {(schoolAddress || schoolPhone) && (
            <p className="report-document-scope">
              {[schoolAddress, schoolPhone].filter(Boolean).join('  ·  ')}
            </p>
          )}
          <h3 className="report-document-title">Report Card</h3>
          <p className="report-document-scope">
            {[className, termName, academicYearName].filter(Boolean).join('  ·  ')}
          </p>
        </div>
        <span className="avatar avatar-lg">
          {student.photoUrl ? <img src={student.photoUrl} alt="" /> : student.fullName.charAt(0)}
        </span>
      </div>

      <div className="report-summary-grid">
        <div className="report-stat">
          <span className="report-stat-label">Name</span>
          <span className="report-stat-value">{student.fullName}</span>
        </div>
        <div className="report-stat">
          <span className="report-stat-label">Student No.</span>
          <span className="report-stat-value">{student.studentNumber || '—'}</span>
        </div>
        <div className="report-stat">
          <span className="report-stat-label">Class</span>
          <span className="report-stat-value">{className || '—'}</span>
        </div>
        {!isEarlyYears && (
          <div className="report-stat">
            <span className="report-stat-label">Position</span>
            <span className="report-stat-value">{position ?? '—'}</span>
          </div>
        )}
        <div className="report-stat">
          <span className="report-stat-label">No. on Roll</span>
          <span className="report-stat-value">{classSize}</span>
        </div>
        <div className="report-stat">
          <span className="report-stat-label">Attendance</span>
          <span className="report-stat-value">
            {attendance.totalDaysRecorded > 0 ? `${attendance.present} of ${attendance.totalDaysRecorded}` : '—'}
          </span>
        </div>
      </div>

      {isEarlyYears ? (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Domain</th>
                <th>Activity</th>
                <th>Rating</th>
              </tr>
            </thead>
            <tbody>
              {(activityDomains || []).flatMap((group) => group.activities.map((activity, index) => (
                <tr key={activity.activityId}>
                  <td className="cell-muted">{index === 0 ? group.domain : ''}</td>
                  <td>{activity.name}</td>
                  <td>{activity.pending ? <span className="cell-muted">Not yet rated</span> : activity.ratingLabel}</td>
                </tr>
              )))}
              {(!activityDomains || activityDomains.length === 0) && (
                <tr>
                  <td colSpan={3} className="cell-muted">No activities set up for this level.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Subject</th>
                <th className="cell-amount">{caLabel}</th>
                <th className="cell-amount">{examLabel}</th>
                <th className="cell-amount">100%</th>
                <th>Grade</th>
                <th>Remark</th>
              </tr>
            </thead>
            <tbody>
              {subjects.map((s, index) => (
                <tr key={s.subjectId}>
                  <td className="cell-muted">{index + 1}</td>
                  <td>{s.subjectName}</td>
                  {s.pending ? (
                    <td colSpan={5} className="cell-muted">Marks not yet confirmed</td>
                  ) : (
                    <>
                      <td className="cell-amount">{s.caScaled.toFixed(1)}</td>
                      <td className="cell-amount">{s.examScaled.toFixed(1)}</td>
                      <td className="cell-amount">{s.totalScore.toFixed(1)}</td>
                      <td>{s.grade || '—'}</td>
                      <td>{s.remark || '—'}</td>
                    </>
                  )}
                </tr>
              ))}
              {subjects.length === 0 && (
                <tr>
                  <td colSpan={7} className="cell-muted">No subjects recorded for this class.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <div className="report-summary-grid">
        {!isEarlyYears && (
          <div className="report-stat">
            <span className="report-stat-label">Aggregate score</span>
            <span className="report-stat-value">{aggregateScore === null ? '—' : aggregateScore.toFixed(1)}</span>
          </div>
        )}
        <div className="report-stat">
          <span className="report-stat-label">Conduct</span>
          <span className="report-stat-value">{conduct || '—'}</span>
        </div>
        <div className="report-stat">
          <span className="report-stat-label">Interest</span>
          <span className="report-stat-value">{interest || '—'}</span>
        </div>
        <div className="report-stat">
          <span className="report-stat-label">Promotion</span>
          <span className="report-stat-value">
            {PROMOTION_LABELS[promotionStatus] || '—'}
            {promotionStatus === 'PROMOTED' && promotedToClassName ? ` to ${promotedToClassName}` : ''}
          </span>
        </div>
      </div>

      <div className="report-document-scope">
        <p><strong>Class Teacher&apos;s Remarks:</strong> {classTeacherRemark || '—'}</p>
        <p><strong>Headteacher&apos;s Remarks:</strong> {headteacherRemark || '—'}</p>
        <p><strong>Next Term Starts:</strong> {formatDateOrDash(nextTermStartDate)}</p>
      </div>

      <div className="report-document-footer">
        <span>Class Teacher&apos;s Signature: ____________________</span>
        <span>Headteacher&apos;s Signature: ____________________</span>
      </div>
      <div className="report-document-footer">
        <span>Generated {formatDateTime(new Date())}</span>
        <span>{status === 'PUBLISHED' ? 'Published' : 'Draft — not yet published'}</span>
      </div>
    </div>
  );
}
