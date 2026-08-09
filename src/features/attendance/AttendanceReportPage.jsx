import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchMyClasses, fetchClassAttendanceReport } from './api';
import { fetchAcademicYears, fetchTerms, fetchClasses } from '../academic/api';
import { generateAttendanceReportPdf, loadImageAsDataUrl } from './attendanceReportPdf';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { MONTHS, formatDateTime } from '../../lib/formatDate';
import { ChevronIcon, DocumentChartIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];
const ICONS = { PRESENT: '✓', LATE: 'L', ABSENT: '✗' };

// Compact "12 Jun" header for a dense day-by-day grid — the full "12th Jun
// 2026" style is for standalone date values, not a column label repeated
// once per school day across a whole term.
function shortDate(dateStr) {
  const [, month, day] = dateStr.split('-').map(Number);
  return `${day} ${MONTHS[month - 1]}`;
}

function printReport() {
  document.body.classList.add('printing-document');
  window.print();
}

export function AttendanceReportPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { user } = useAuth();
  const toast = useToast();
  const [exporting, setExporting] = useState(false);

  const [academicYearId, setAcademicYearId] = useState('');
  const [termId, setTermId] = useState('');
  const [classId, setClassId] = useState('');

  const { data: academicYears = EMPTY_ARRAY } = useQuery({ queryKey: ['academic-years'], queryFn: fetchAcademicYears });
  const { data: terms = EMPTY_ARRAY } = useQuery({
    queryKey: ['terms', academicYearId],
    queryFn: () => fetchTerms(academicYearId),
    enabled: !!academicYearId,
  });
  const { data: myClasses, isLoading: myClassesLoading } = useQuery({
    queryKey: ['attendance-my-classes'], queryFn: fetchMyClasses,
  });
  const { data: allClasses = EMPTY_ARRAY } = useQuery({
    queryKey: ['classes'],
    queryFn: () => fetchClasses(),
    enabled: !!myClasses?.unrestricted,
  });

  useEffect(() => {
    if (!academicYearId && academicYears.length > 0) {
      setAcademicYearId((academicYears.find((y) => y.isCurrent) || academicYears[0]).id);
    }
  }, [academicYears, academicYearId]);

  useEffect(() => {
    setTermId('');
  }, [academicYearId]);

  useEffect(() => {
    if (!termId && terms.length > 0) {
      setTermId((terms.find((t) => t.isCurrent) || terms[0]).id);
    }
  }, [terms, termId]);

  const unrestricted = !!myClasses?.unrestricted;
  const classOptions = unrestricted
    ? allClasses.map((c) => ({ id: c.id, name: c.name }))
    : (myClasses?.classes || EMPTY_ARRAY);
  const noClasses = !myClassesLoading && !unrestricted && classOptions.length === 0;

  const ready = !!classId && !!termId;
  const { data: report, isLoading, error } = useQuery({
    queryKey: ['attendance-class-report', classId, termId],
    queryFn: () => fetchClassAttendanceReport({ classId, termId }),
    enabled: ready,
    retry: false,
  });

  useEffect(() => {
    if (error) toast.error(getErrorMessage(error, 'You cannot access this class.'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [error]);

  const dates = report?.dates || EMPTY_ARRAY;
  const rows = report?.rows || EMPTY_ARRAY;

  const selectedClass = classOptions.find((c) => c.id === classId);
  const selectedTerm = terms.find((t) => t.id === termId);
  const selectedAcademicYear = academicYears.find((y) => y.id === academicYearId);
  const logoUrl = user?.schoolLogoUrl || null;

  useEffect(() => {
    const clearPrintClass = () => document.body.classList.remove('printing-document');
    window.addEventListener('afterprint', clearPrintClass);
    return () => window.removeEventListener('afterprint', clearPrintClass);
  }, []);

  const handleDownload = async () => {
    setExporting(true);
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      generateAttendanceReportPdf({
        dates,
        rows,
        className: selectedClass?.name,
        termName: selectedTerm?.name,
        academicYearName: selectedAcademicYear?.name,
        schoolName: user?.schoolName,
        logoDataUrl,
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate PDF.'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><DocumentChartIcon /></span>
        <div className="page-header-text">
          <h2 className="report-page-title">Attendance Report</h2>
          <p className="page-subhead">
            Every recorded school day for a class and term, at a glance. Pick a class and term below to see each
            student&apos;s day-by-day present/late/absent record, with a running total of each at the end of the row.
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

      {noClasses ? (
        <p className="cell-muted">
          You are not registered as the class teacher for any class yet. Contact your school administrator to get
          assigned before you can view attendance reports.
        </p>
      ) : (
        <>
          <div className="fee-amount-scope-row">
            <div className="form-field">
              <label htmlFor="attendance-report-year">Academic year</label>
              <select id="attendance-report-year" value={academicYearId} onChange={(e) => setAcademicYearId(e.target.value)}>
                <option value="" disabled>Select year</option>
                {academicYears.map((y) => (
                  <option key={y.id} value={y.id}>{y.name}{y.isCurrent ? ' (current)' : ''}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="attendance-report-term">Term</label>
              <select id="attendance-report-term" value={termId} onChange={(e) => setTermId(e.target.value)} disabled={!academicYearId}>
                <option value="" disabled>Select term</option>
                {terms.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}{t.isCurrent ? ' (current)' : ''}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="attendance-report-class">Class</label>
              <select id="attendance-report-class" value={classId} onChange={(e) => setClassId(e.target.value)}>
                <option value="" disabled>Select class</option>
                {classOptions.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          </div>

          {!ready ? (
            <p className="cell-muted">Select a term and class to see the attendance report.</p>
          ) : error ? (
            <p className="cell-muted">{getErrorMessage(error, 'You cannot access this class.')}</p>
          ) : isLoading ? (
            <p>Loading…</p>
          ) : (
            <>
              <div className="report-preview-toolbar">
                <p className="cell-muted">
                  {selectedClass?.name} — {selectedTerm?.name} — {selectedAcademicYear?.name}
                </p>
                <div className="row-actions">
                  <button type="button" onClick={printReport}>Print</button>
                  <button type="button" onClick={handleDownload} disabled={exporting}>
                    {exporting ? 'Preparing PDF…' : 'Download PDF'}
                  </button>
                </div>
              </div>
              <div className="report-print-area">
                <div className="report-document">
                  <div className="report-document-header">
                    {logoUrl && <img src={logoUrl} alt="" className="report-document-logo" />}
                    <div>
                      <p className="report-document-school">{user?.schoolName || 'School'}</p>
                      <h3 className="report-document-title">Attendance Report</h3>
                      <p className="report-document-scope">
                        {[selectedClass?.name, selectedTerm?.name, selectedAcademicYear?.name].filter(Boolean).join('  ·  ')}
                      </p>
                    </div>
                  </div>

                  <div className="attendance-report-legend">
                    <span className="attendance-report-legend-item">
                      <span className="attendance-report-icon status-present">{ICONS.PRESENT}</span> Present
                    </span>
                    <span className="attendance-report-legend-item">
                      <span className="attendance-report-icon status-late">{ICONS.LATE}</span> Late
                    </span>
                    <span className="attendance-report-legend-item">
                      <span className="attendance-report-icon status-absent">{ICONS.ABSENT}</span> Absent
                    </span>
                  </div>

                  {dates.length === 0 ? (
                    <p className="cell-muted">No attendance has been recorded for this class and term yet.</p>
                  ) : (
                    <div className="table-scroll">
                      <table>
                        <thead>
                          <tr>
                            <th>#</th>
                            <th>Student</th>
                            {dates.map((d) => <th key={d} className="cell-amount">{shortDate(d)}</th>)}
                            <th className="cell-amount">Present</th>
                            <th className="cell-amount">Late</th>
                            <th className="cell-amount">Absent</th>
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map((row, index) => (
                            <tr key={row.student.id}>
                              <td className="cell-muted">{index + 1}</td>
                              <td>{row.student.fullName}</td>
                              {dates.map((d) => {
                                const status = row.statusesByDate[d];
                                return (
                                  <td key={d} className="cell-amount">
                                    {status ? (
                                      <span className={`attendance-report-icon status-${status.toLowerCase()}`}>{ICONS[status]}</span>
                                    ) : '—'}
                                  </td>
                                );
                              })}
                              <td className="cell-amount">{row.counts.PRESENT}</td>
                              <td className="cell-amount">{row.counts.LATE}</td>
                              <td className="cell-amount">{row.counts.ABSENT}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <div className="report-document-footer">
                    <span>Generated {formatDateTime(new Date())}</span>
                    <span>{rows.length} student{rows.length === 1 ? '' : 's'} — {dates.length} day{dates.length === 1 ? '' : 's'} recorded</span>
                  </div>
                </div>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
