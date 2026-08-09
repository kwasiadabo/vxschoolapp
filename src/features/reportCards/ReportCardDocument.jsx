import { Fragment } from 'react';
import { formatDateOrDash, formatDateTime } from '../../lib/formatDate';
import { getOnColor, isValidHexColor } from '../../lib/colorContrast';
import { DEFAULT_BRAND_COLOR, DEFAULT_BRAND_COLOR_SECONDARY } from '../students/idCardTemplates/shared';
import {
  deriveStrengthsAndDeveloping, deriveSubjectsAverageRow, ordinal,
} from './reportCardInsights';
import {
  BEHAVIOR_PROGRESS_FIELDS, GENERAL_COMMENTS_FIELDS, LEARNING_BEHAVIOUR_FIELDS, GROWTH_MINDSET_FIELDS, EFFORT_SCHEME,
} from './behaviorFields';

const PROMOTION_LABELS = { PROMOTED: 'Promoted', REPEATED: 'Repeated' };

// One fixed color per behavior-progress row, in BEHAVIOR_PROGRESS_FIELDS
// order — a deliberate departure from this app's usual single-accent-color
// rule (see the ui-ux-designer skill's anti-rainbow guidance), because the
// reference document this component is matching uses a distinct color per
// row and the brief asked for the reference's exact look, charts included.
const BEHAVIOR_BAR_COLORS = [
  '#22d3ee', '#facc15', '#c4b5fd', '#34d399', '#ec4899', '#fb923c',
  '#fda4af', '#3b82f6', '#bae6fd', '#a3a635', '#9ca3af', '#a78bfa',
];

function PhoneIcon() {
  return (
    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.4 0 .8-.2 1L6.6 10.8Z" fill="currentColor" />
    </svg>
  );
}

function MailIcon() {
  return (
    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M3 5.5A1.5 1.5 0 0 1 4.5 4h15A1.5 1.5 0 0 1 21 5.5v13a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5v-13Z" stroke="currentColor" strokeWidth="1.6" />
      <path d="m4 6 8 6 8-6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function PinIcon() {
  return (
    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 21s7-6.4 7-11.6A7 7 0 0 0 5 9.4C5 14.6 12 21 12 21Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="12" cy="9.4" r="2.3" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

// Only renders a row for a field the teacher actually filled in — a fixed
// key schema (see behaviorFields.js) always submits every key, so most of
// them are null on any given card, and an all-blank section would just be
// noise on the printed page. Rendered as stacked label/answer row pairs
// (not a label|value table) to match the reference document.
function CommentSection({ title, fields, values, accent }) {
  const rows = fields.filter((f) => values && values[f.key]);
  if (rows.length === 0) return null;
  return (
    <div className="report-card-comment-section">
      <p className="report-card-comment-heading" data-accent={accent}>{title}</p>
      <table className="report-card-comment-table">
        <tbody>
          {rows.map((f) => (
            <Fragment key={f.key}>
              <tr className="report-card-comment-label-row" data-accent={accent}>
                <td>{f.label}</td>
              </tr>
              <tr>
                <td className="report-card-comment-answer">{values[f.key]}</td>
              </tr>
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// The percentage label sits outside the colored track (not overlaid on top
// of it) — an overlay would need a contrast-flipping trick to stay legible
// against 12 different fixed bar colors, which rendered as garbled text in
// practice; a plain label beside the track is simple and always readable.
function BehaviorBar({ value, color }) {
  return (
    <span className="report-card-behavior-bar-wrap">
      <span className="report-card-behavior-bar-track">
        <span className="report-card-behavior-bar-fill" style={{ width: `${value}%`, background: color }} />
      </span>
      <span className="report-card-behavior-bar-pct">{value}%</span>
    </span>
  );
}

export function ReportCardDocument({
  reportCard, schoolName, schoolLogoUrl, schoolAddress, schoolPhone, schoolEmail,
  className, termName, academicYearName,
  caWeight, examWeight, gradeBands, bestAggregateSubjectCount, headteacherSignatureUrl,
  brandColor, brandColorSecondary, promotedToClassName, qrDataUrl, history,
}) {
  if (!reportCard) return null;

  const {
    student, subjects, activityDomains, isEarlyYears, attendance, position, classSize, aggregateScore,
    totalSubjects, subjectsPassed, subjectsFailed, bestAggregate, passMarkPercent,
    conduct, interest, classTeacherRemark, headteacherRemark, promotionStatus, nextTermStartDate, status,
    behaviorProgress, generalComments, learningBehaviourComments, growthMindsetComments,
  } = reportCard;

  const primary = isValidHexColor(brandColor) ? brandColor : DEFAULT_BRAND_COLOR;
  const secondary = isValidHexColor(brandColorSecondary) ? brandColorSecondary : DEFAULT_BRAND_COLOR_SECONDARY;
  const style = {
    '--rc-primary': primary,
    '--rc-secondary': secondary,
    '--rc-on-primary': getOnColor(primary),
    '--rc-on-secondary': getOnColor(secondary),
  };

  const caLabel = `${Math.round((caWeight ?? 0.3) * 100)}%`;
  const examLabel = `${Math.round((examWeight ?? 0.7) * 100)}%`;

  // "Raw Score" on the physical card is the sum of each subject's own
  // out-of-100 total (caScaled + examScaled already add up to 100), over
  // how many subjects actually have a confirmed score — not a separate
  // field the backend tracks.
  const confirmedSubjectCount = subjects.filter((s) => !s.pending).length;
  const rawScoreMax = confirmedSubjectCount * 100;

  const { strengths, developing } = isEarlyYears ? { strengths: [], developing: [] } : deriveStrengthsAndDeveloping(subjects);
  const averageRow = isEarlyYears ? null : deriveSubjectsAverageRow(subjects, gradeBands);
  const promotionLabel = PROMOTION_LABELS[promotionStatus] || null;
  const behaviorRows = BEHAVIOR_PROGRESS_FIELDS.filter(
    (f) => behaviorProgress && behaviorProgress[f.key] !== null && behaviorProgress[f.key] !== undefined,
  );
  const behaviorLeft = behaviorRows.slice(0, 6);
  const behaviorRight = behaviorRows.slice(6, 12);
  const behaviorColorByKey = new Map(BEHAVIOR_PROGRESS_FIELDS.map((f, i) => [f.key, BEHAVIOR_BAR_COLORS[i]]));

  const chartMax = 1000;
  const chartTicks = [1000, 800, 600, 400, 200, 0];

  return (
    <div className="report-document report-card" style={style}>
      <div className="report-card-header">
        <div className="report-card-brand">
          {schoolLogoUrl && <img src={schoolLogoUrl} alt="" className="report-card-logo" />}
          <p className="report-card-school-name">{schoolName || 'School'}</p>
        </div>
        <div className="report-card-ribbon">
          {schoolAddress && <p><PinIcon />{schoolAddress}</p>}
          {schoolPhone && <p><PhoneIcon />{schoolPhone}</p>}
          {schoolEmail && <p><MailIcon />{schoolEmail}</p>}
        </div>
      </div>

      <h1 className="report-card-title">Learner End-of-Term Report</h1>

      <table className="report-card-bordered-table report-card-topinfo-table">
        <tbody>
          <tr>
            <th>Academic Year</th>
            <td>{academicYearName || '—'}</td>
            <th>Total Term Days</th>
            <td>{attendance.totalDaysRecorded || '—'}</td>
            <th>Pass Mark</th>
            <td>{passMarkPercent !== null && passMarkPercent !== undefined ? `${passMarkPercent}%` : '—'}</td>
          </tr>
          <tr>
            <th>Term</th>
            <td>{termName || '—'}</td>
            <th>School Reopens</th>
            <td colSpan={2}>{formatDateOrDash(nextTermStartDate)}</td>
            <th>No. on Roll</th>
            <td>{classSize}</td>
          </tr>
        </tbody>
      </table>

      <table className="report-card-bordered-table report-card-student-table">
        <tbody>
          <tr>
            <td className="report-card-photo-cell" rowSpan={5}>
              <span className="report-card-photo avatar avatar-lg">
                {student.photoUrl ? <img src={student.photoUrl} alt="" /> : student.fullName.charAt(0)}
              </span>
            </td>
            <th>Student Name</th>
            <td colSpan={5} className="report-card-student-name-cell">{student.fullName}</td>
          </tr>
          <tr>
            <th>Admission No.</th>
            <td>{student.studentNumber || '—'}</td>
            <th colSpan={2} className="report-card-subhead-cell">Attendance Analysis</th>
            <th>Total Subjects</th>
            <td>{isEarlyYears ? '—' : totalSubjects}</td>
          </tr>
          <tr>
            <th>Class</th>
            <td>{className || '—'}</td>
            <th>Times Present</th>
            <td>{attendance.present}</td>
            <th>Subjects Passed</th>
            <td>{isEarlyYears || subjectsPassed === null ? '—' : subjectsPassed}</td>
          </tr>
          <tr>
            <th>Total Score</th>
            <td>{isEarlyYears || aggregateScore === null ? '—' : `${aggregateScore.toFixed(2)} of ${rawScoreMax}`}</td>
            <th>Times Late</th>
            <td>{attendance.late}</td>
            <th>Subjects Failed</th>
            <td>{isEarlyYears || subjectsFailed === null ? '—' : subjectsFailed}</td>
          </tr>
          <tr>
            <th>Attendance</th>
            <td>{attendance.totalDaysRecorded > 0 ? `${attendance.present} of ${attendance.totalDaysRecorded} days` : '—'}</td>
            <th>Times Absent</th>
            <td>{attendance.absent}</td>
            <th>{bestAggregateSubjectCount ? `Best ${bestAggregateSubjectCount} Aggregate` : 'Best Aggregate'}</th>
            <td>{isEarlyYears || bestAggregate === null || bestAggregate === undefined ? '—' : bestAggregate}</td>
          </tr>
        </tbody>
      </table>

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
                <th>Subject</th>
                <th className="cell-amount">{caLabel}</th>
                <th className="cell-amount">{examLabel}</th>
                <th className="cell-amount report-card-total-cell">Total</th>
                <th className="report-card-grade-cell">Grade</th>
                <th>Remarks</th>
                <th>Effort</th>
                <th className="cell-amount">Class Avg</th>
                <th className="cell-amount">Rank</th>
              </tr>
            </thead>
            <tbody>
              {subjects.map((s) => (
                <tr key={s.subjectId}>
                  <td>{s.subjectName}</td>
                  {s.pending ? (
                    <td colSpan={8} className="cell-muted">Marks not yet confirmed</td>
                  ) : (
                    <>
                      <td className="cell-amount">{s.caScaled.toFixed(0)}</td>
                      <td className="cell-amount">{s.examScaled.toFixed(0)}</td>
                      <td className="cell-amount report-card-total-cell">{s.totalScore.toFixed(2)}</td>
                      <td className="report-card-grade-cell">{s.grade || '—'}</td>
                      <td>{s.remark || '—'}</td>
                      <td>{s.effort || '—'}</td>
                      <td className="cell-amount">{s.classAverage ?? '—'}</td>
                      <td className="cell-amount">{s.rank ? ordinal(s.rank) : '—'}</td>
                    </>
                  )}
                </tr>
              ))}
              {subjects.length === 0 && (
                <tr>
                  <td colSpan={9} className="cell-muted">No subjects recorded for this class.</td>
                </tr>
              )}
              {averageRow && (
                <tr className="report-card-avg-row">
                  <td>Average Scores</td>
                  <td className="cell-amount">{averageRow.caScaled.toFixed(0)}</td>
                  <td className="cell-amount">{averageRow.examScaled.toFixed(0)}</td>
                  <td className="cell-amount report-card-total-cell">{averageRow.totalScore.toFixed(2)}</td>
                  <td className="report-card-grade-cell">{averageRow.grade || '—'}</td>
                  <td>{averageRow.remark || '—'}</td>
                  <td>{averageRow.effort || '—'}</td>
                  <td className="cell-amount">{averageRow.classAverage !== null ? averageRow.classAverage.toFixed(2) : '—'}</td>
                  <td className="cell-amount">{position ? ordinal(position) : '—'}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <div className="report-card-promo-bar">
        <span><strong>Promotion Status</strong> {promotionLabel ? `${promotionLabel}${promotedToClassName ? ` to ${promotedToClassName}` : ''}` : 'Not applicable'}</span>
        {!isEarlyYears && <span className="report-card-promo-position">Position: <strong>{position ? `${ordinal(position)} of ${classSize}` : '—'}</strong></span>}
      </div>

      <div className="report-card-remark-box">
        <p className="report-card-remark-heading">Class Teacher&apos;s Remarks</p>
        <p className="report-card-remark-text">{classTeacherRemark || '—'}</p>
      </div>
      <div className="report-card-remark-box">
        <p className="report-card-remark-heading">Head Teacher&apos;s Remark</p>
        <p className="report-card-remark-text">{headteacherRemark || '—'}</p>
      </div>
      {(conduct || interest) && (
        <div className="report-card-remark-box">
          {conduct && <p className="report-card-remark-text"><strong>Conduct:</strong> {conduct}</p>}
          {interest && <p className="report-card-remark-text"><strong>Interest:</strong> {interest}</p>}
        </div>
      )}

      {!isEarlyYears && (strengths.length > 0 || developing.length > 0) && (
        <div className="report-card-strengths">
          <p className="report-card-bar-heading">Learner Strengths &amp; Areas for Improvement</p>
          <table className="report-card-bordered-table report-card-strengths-table">
            <tbody>
              <tr>
                <th>Areas of Strength</th>
                <td>{strengths.join(' · ') || '—'}</td>
              </tr>
              <tr>
                <th>Areas Developing</th>
                <td>{developing.join(' · ') || '—'}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {!isEarlyYears && (
        <div className="report-card-bottom-grid">
          {gradeBands?.length > 0 && (
            <div>
              <p className="report-card-bar-heading">Grade Scheme</p>
              <table className="report-card-bordered-table report-card-scheme-table">
                <thead><tr><th>Score</th><th>Grade</th><th>Performance Band</th></tr></thead>
                <tbody>
                  {gradeBands.map((band) => (
                    <tr key={`${band.minScore}-${band.maxScore}`}>
                      <td>{band.minScore} - {band.maxScore}</td>
                      <td>{band.grade}</td>
                      <td>{band.remark}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div>
            <div className="report-card-signature-block">
              {headteacherSignatureUrl && <img src={headteacherSignatureUrl} alt="" className="report-document-signature-img" />}
              <p className="report-card-signature-label">Headteacher&apos;s Signature</p>
            </div>
            <p className="report-card-bar-heading">Effort Scheme</p>
            <table className="report-card-bordered-table report-card-scheme-table">
              <thead><tr><th>Grade</th><th>Meaning</th></tr></thead>
              <tbody>
                {EFFORT_SCHEME.map((e) => (
                  <tr key={e.grade}><td>{e.grade}</td><td>{e.label}</td></tr>
                ))}
              </tbody>
            </table>
          </div>

          <div>
            <p className="report-card-bar-heading">Performance Chart</p>
            <div className="report-card-chart-box">
              <div className="report-card-chart-axis">
                {chartTicks.map((tick) => <span key={tick}>{tick}</span>)}
              </div>
              <div className="report-card-chart-plot">
                {(history && history.length > 0 ? history : []).map((h) => (
                  <div key={h.termId} className="report-card-chart-bar-col">
                    {h.totalScore !== null && <span className="report-card-chart-bar-value">{h.totalScore.toFixed(0)}</span>}
                    <span className="report-card-chart-bar-track">
                      <span
                        className="report-card-chart-bar"
                        style={{ height: `${Math.min(((h.totalScore || 0) / chartMax) * 100, 100)}%` }}
                      />
                    </span>
                    <span className="report-card-chart-bar-label">{h.termName}</span>
                  </div>
                ))}
                {(!history || history.length === 0) && <p className="cell-muted report-card-chart-empty">No prior terms yet</p>}
              </div>
            </div>
            {qrDataUrl && (
              <div className="report-card-qr">
                <img src={qrDataUrl} alt="Scan to verify" />
                <span>Scan to verify</span>
              </div>
            )}
          </div>
        </div>
      )}

      {!isEarlyYears && behaviorRows.length > 0 && (
        <div className="report-card-behavior-section">
          <p className="report-card-bar-heading">Behaviour Progress</p>
          <table className="report-card-bordered-table report-card-behavior-table">
            <thead>
              <tr><th>Behaviour</th><th>Progress</th><th>Behaviour</th><th>Progress</th></tr>
            </thead>
            <tbody>
              {behaviorLeft.map((f, i) => (
                <tr key={f.key}>
                  <td>{f.label}</td>
                  <td>
                    <BehaviorBar value={behaviorProgress[f.key]} color={behaviorColorByKey.get(f.key)} />
                  </td>
                  {behaviorRight[i] ? (
                    <>
                      <td>{behaviorRight[i].label}</td>
                      <td>
                        <BehaviorBar value={behaviorProgress[behaviorRight[i].key]} color={behaviorColorByKey.get(behaviorRight[i].key)} />
                      </td>
                    </>
                  ) : (<><td /><td /></>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <CommentSection title="General Comments" fields={GENERAL_COMMENTS_FIELDS} values={generalComments} accent="secondary" />
      <CommentSection title="Comments on Learning Behaviour" fields={LEARNING_BEHAVIOUR_FIELDS} values={learningBehaviourComments} accent="primary" />
      <CommentSection title="Comments on Growth Mindset" fields={GROWTH_MINDSET_FIELDS} values={growthMindsetComments} accent="secondary" />

      <div className="report-card-footerbar">
        <span>Generated {formatDateTime(new Date())}</span>
        <span>{status === 'PUBLISHED' ? 'Published' : 'Draft — not yet published'}</span>
      </div>
    </div>
  );
}
