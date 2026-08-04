import { formatDateOrDash, formatDateTime } from '../../lib/formatDate';

export function ReportCardDocument({
  reportCard, schoolName, schoolLogoUrl, schoolAddress, schoolPhone, schoolEmail,
  className, termName, academicYearName, termStartDate, termEndDate,
  caWeight, examWeight, gradeBands, headteacherSignatureUrl,
}) {
  if (!reportCard) return null;

  const {
    student, subjects, activityDomains, isEarlyYears, attendance, position, classSize, aggregateScore,
    conduct, interest, classTeacherRemark, headteacherRemark, nextTermStartDate, status,
  } = reportCard;

  const caLabel = `${Math.round((caWeight ?? 0.3) * 100)}%`;
  const examLabel = `${Math.round((examWeight ?? 0.7) * 100)}%`;

  // "Raw Score" on the physical card is the sum of each subject's own
  // out-of-100 total (caScaled + examScaled already add up to 100), over
  // how many subjects actually have a confirmed score — not a separate
  // field the backend tracks.
  const confirmedSubjectCount = subjects.filter((s) => !s.pending).length;
  const rawScoreMax = confirmedSubjectCount * 100;

  const contactLine = [schoolPhone, schoolEmail].filter(Boolean).join('  /  ');

  const brand = (
    <div className="report-card-brand">
      {schoolLogoUrl && <img src={schoolLogoUrl} alt="" className="report-card-logo" />}
      <p className="report-card-school-name">{schoolName || 'School'}</p>
      {schoolAddress && <p className="report-card-brand-line">{schoolAddress}</p>}
      {contactLine && <p className="report-card-brand-line">{contactLine}</p>}
    </div>
  );

  return (
    <div className="report-document report-card">
      <div className="report-card-header">
        {brand}
        <span className="report-card-photo avatar avatar-lg">
          {student.photoUrl ? <img src={student.photoUrl} alt="" /> : student.fullName.charAt(0)}
        </span>
      </div>

      <div className="report-card-title-box">
        <span>Report Card</span>
      </div>

      <div className="report-card-idrow">
        <div>
          <p><strong>Name:</strong> {student.fullName}</p>
          <p><strong>Term:</strong> {[termName, academicYearName].filter(Boolean).join(' - ')}</p>
        </div>
        <div className="report-card-idrow-right">
          <p><strong>Class:</strong> {className || '—'}</p>
          <p><strong>Student ID:</strong> {student.studentNumber || '—'}</p>
        </div>
      </div>

      {!isEarlyYears && gradeBands?.length > 0 && (
        <p className="report-card-grading-legend">
          <strong>Grading System:</strong>{' '}
          {gradeBands.map((band, index) => (
            <span key={`${band.minScore}-${band.maxScore}`}>
              [({band.minScore} - {band.maxScore}) {band.grade} - {band.remark}]
              {index < gradeBands.length - 1 ? ', ' : '.'}
            </span>
          ))}
        </p>
      )}

      {isEarlyYears ? (
        <div className="table-scroll">
          <table className="report-card-table">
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
          <table className="report-card-table">
            <thead>
              <tr>
                <th>Subjects</th>
                <th className="cell-amount">{caLabel}</th>
                <th className="cell-amount">{examLabel}</th>
                <th className="cell-amount report-card-total-cell">100%</th>
                <th className="report-card-grade-cell">Grade</th>
                <th>Remarks</th>
              </tr>
            </thead>
            <tbody>
              {subjects.map((s) => (
                <tr key={s.subjectId}>
                  <td>{s.subjectName}</td>
                  {s.pending ? (
                    <td colSpan={5} className="cell-muted">Marks not yet confirmed</td>
                  ) : (
                    <>
                      <td className="cell-amount">{s.caScaled.toFixed(0)}</td>
                      <td className="cell-amount">{s.examScaled.toFixed(0)}</td>
                      <td className="cell-amount report-card-total-cell">{s.totalScore.toFixed(0)}</td>
                      <td className="report-card-grade-cell">{s.grade || '—'}</td>
                      <td>{s.remark || '—'}</td>
                    </>
                  )}
                </tr>
              ))}
              {subjects.length === 0 && (
                <tr>
                  <td colSpan={6} className="cell-muted">No subjects recorded for this class.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <h4 className="report-card-section-heading">Additional Information</h4>

      <p className="report-card-line"><strong>Class Teacher&apos;s Remarks:</strong> {classTeacherRemark || '—'}</p>
      <p className="report-card-line"><strong>Headteacher&apos;s Remarks:</strong> {headteacherRemark || '—'}</p>

      <div className="report-card-info-row">
        <span>
          <strong>Attendance:</strong>{' '}
          {attendance.totalDaysRecorded > 0 ? `${attendance.present} out of ${attendance.totalDaysRecorded}` : '—'}
        </span>
        <span><strong>No on Roll:</strong> {classSize}</span>
        {!isEarlyYears && <span><strong>Position:</strong> {position ?? '—'}</span>}
        <span><strong>School Started:</strong> {formatDateOrDash(termStartDate)}</span>
        <span><strong>School Ended:</strong> {formatDateOrDash(termEndDate)}</span>
      </div>

      {!isEarlyYears && (
        <p className="report-card-line">
          <strong>Raw Score:</strong> {aggregateScore === null ? '—' : `${aggregateScore.toFixed(0)} / ${rawScoreMax}`}
        </p>
      )}

      <p className="report-card-line"><strong>Next Term Starts:</strong> {formatDateOrDash(nextTermStartDate)}</p>
      <p className="report-card-line"><strong>Interest:</strong> {interest || '—'}</p>
      <p className="report-card-line"><strong>Conduct:</strong> {conduct || '—'}</p>

      <div className="report-document-footer">
        <span>Class Teacher&apos;s Signature: ____________________</span>
        <span className="report-document-signature">
          {headteacherSignatureUrl ? (
            <>
              <img src={headteacherSignatureUrl} alt="" className="report-document-signature-img" />
              <span>Headteacher&apos;s Signature</span>
            </>
          ) : "Headteacher's Signature: ____________________"}
        </span>
      </div>

      {brand}

      <p className="report-card-status">
        Generated {formatDateTime(new Date())} · {status === 'PUBLISHED' ? 'Published' : 'Draft — not yet published'}
      </p>
    </div>
  );
}
