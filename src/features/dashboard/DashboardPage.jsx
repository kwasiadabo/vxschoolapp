import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LabelList,
  Cell,
  AreaChart,
  Area,
} from 'recharts';
import { fetchAcademicYears, fetchLevels } from '../academic/api';
import { fetchStudents } from '../students/api';
import { fetchStaff } from '../staff/api';
import { fetchBillAnalytics, fetchPaymentAnalytics } from '../financials/api';
import {
  fetchMyAttendanceAnalytics,
  fetchMyRegisterStatus,
} from '../attendance/api';
import { fetchMyExamAnalytics } from '../assessment/api';
import { fetchDutyRoster } from '../duties/api';
import { useAuth } from '../../store/AuthContext';
import { useTheme } from '../../store/ThemeContext';
import { formatDate, formatMonthYear } from '../../lib/formatDate';
import { DashboardIcon } from '../../app/AppLayout';

// Levels are now a single merged "Pre-school" Level per school (see
// utils/defaultLevels.js) — grouped by category rather than hardcoded to one
// row so this keeps working even if that ever changes back. NURSERY/KG stay
// distinct category codes internally (see reportCards/service.js's
// isEarlyYearsCategory) even though only NURSERY is actually used by any
// Level row post-merge.
const LEVEL_GROUPS = [
  { label: 'Pre-school', categories: ['NURSERY', 'KG'] },
  { label: 'PRIMARY', categories: ['PRIMARY'] },
  { label: 'JHS', categories: ['JHS'] },
];

// Matches config/plans.js's population-tiered codes (features/platform/
// AnalyticsPage.jsx keeps its own copy of this same mapping).
const PLAN_NAMES = {
  trial: 'Trial',
  tier_small: 'Starter',
  tier_medium: 'Growth',
  tier_large: 'Enterprise',
};

const ROLE_LABELS = {
  SCHOOL_ADMIN: 'System Admin',
  ADMINISTRATOR: 'Administrator',
  HEAD_TEACHER: 'Headmaster',
  TEACHER: 'Teacher',
  ACCOUNTANT: 'Accountant',
};

const STATUS_LABELS = {
  ACTIVE: 'Active',
  TRANSFERRED: 'Transferred',
  WITHDRAWN: 'Withdrawn',
  GRADUATED: 'Graduated',
};

const STAGE_LABELS = {
  ENROLLED: 'Enrolled',
  CLASS_ASSIGNED: 'Admitted',
  ADMITTED: 'Fully admitted',
};

// Same validated palette + theme wiring as the financials analytics pages
// (BillAnalyticsPage.jsx, PaymentAnalyticsPage.jsx) — reused verbatim per the
// dataviz skill: one system across the app, not a new one per page.
const CATEGORICAL = {
  light: [
    '#2a78d6',
    '#1baf7a',
    '#eda100',
    '#008300',
    '#4a3aa7',
    '#e34948',
    '#e87ba4',
    '#eb6834',
  ],
  dark: [
    '#3987e5',
    '#199e70',
    '#c98500',
    '#008300',
    '#9085e9',
    '#e66767',
    '#d55181',
    '#d95926',
  ],
};
const CHROME = {
  light: { grid: '#e1e0d9', tick: '#52514e' },
  dark: { grid: '#2c2c2a', tick: '#c3c2b7' },
};

const today = () => new Date().toISOString().slice(0, 10);
const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
};

const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

// Monday-through-Sunday, matching the school week — Date#getDay() is
// 0 (Sun) .. 6 (Sat), so Monday is however many days back from today's
// index (wrapping Sunday to "6 days after the preceding Monday").
function getCurrentWeekDates() {
  const now = new Date();
  const daysSinceMonday = (now.getDay() + 6) % 7;
  const monday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - daysSinceMonday,
  );
  const todayIso = today();

  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(
      monday.getFullYear(),
      monday.getMonth(),
      monday.getDate() + i,
    );
    const iso = d.toISOString().slice(0, 10);
    return {
      iso,
      weekdayName: WEEKDAY_NAMES[d.getDay()],
      dayLabel: formatDate(iso),
      isToday: iso === todayIso,
    };
  });
}

function toGHS(pesewas) {
  return Math.round((pesewas || 0) / 100);
}
function formatGHSWhole(n) {
  return `GH₵ ${Number(n || 0).toLocaleString()}`;
}

function findCurrentTerm(years) {
  for (const year of years) {
    const term = (year.Terms || []).find((t) => t.isCurrent);
    if (term) return { year, term };
  }
  return null;
}

function CountTooltip({ active, payload, label, unit }) {
  if (!active || !payload || payload.length === 0) return null;
  const value = payload[0].value;
  return (
    <div className="chart-tooltip">
      {label && <p className="chart-tooltip-label">{label}</p>}
      <p className="chart-tooltip-row">
        {value} {unit}
        {value === 1 ? '' : 's'}
      </p>
    </div>
  );
}

function ValueTooltip({ active, payload, label, suffix = '' }) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="chart-tooltip">
      {label && <p className="chart-tooltip-label">{label}</p>}
      {payload.map((entry) => (
        <p key={entry.dataKey || entry.name} className="chart-tooltip-row">
          <span style={{ color: entry.color }}>●</span> {entry.name}:{' '}
          {entry.value}
          {suffix}
        </p>
      ))}
    </div>
  );
}

function MoneyTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="chart-tooltip">
      {label && <p className="chart-tooltip-label">{label}</p>}
      {payload.map((entry) => (
        <p key={entry.dataKey || entry.name} className="chart-tooltip-row">
          <span style={{ color: entry.color }}>●</span> {entry.name}:{' '}
          {formatGHSWhole(entry.value)}
        </p>
      ))}
    </div>
  );
}

// A horizontal ranked-bar chart, reused across every breakdown on this page
// (level/status/gender/funnel/position are all "N categories, each with a
// count" — same shape, same chart, so one component instead of six copies).
function CountBarChart({ data, chrome, categorical, unit, labelWidth = 120 }) {
  return (
    <ResponsiveContainer width="100%" height={Math.max(160, data.length * 42)}>
      <BarChart data={data} layout="vertical" margin={{ left: 8, right: 40 }}>
        <CartesianGrid horizontal={false} stroke={chrome.grid} />
        <XAxis
          type="number"
          allowDecimals={false}
          tick={{ fill: chrome.tick, fontSize: 12 }}
        />
        <YAxis
          type="category"
          dataKey="name"
          width={labelWidth}
          tick={{ fill: chrome.tick, fontSize: 12 }}
        />
        <Tooltip
          content={<CountTooltip unit={unit} />}
          cursor={{ fill: chrome.grid }}
        />
        <Bar dataKey="count" name="Count" radius={[0, 4, 4, 0]}>
          {data.map((entry, i) => (
            <Cell key={entry.name} fill={categorical[i % categorical.length]} />
          ))}
          <LabelList
            dataKey="count"
            position="right"
            fill={chrome.tick}
            fontSize={11}
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function DashboardPage() {
  const { user, hasRole } = useAuth();
  const { theme } = useTheme();
  const categorical = CATEGORICAL[theme] || CATEGORICAL.light;
  const chrome = CHROME[theme] || CHROME.light;

  const isSchoolAdmin = hasRole('SCHOOL_ADMIN');
  const canSeeFinance = hasRole('SCHOOL_ADMIN', 'ACCOUNTANT', 'HEAD_TEACHER');
  const isTeacher = hasRole('TEACHER');
  const roleLabel = user?.roles
    ?.map((role) => ROLE_LABELS[role] || role)
    .join(', ');

  // What this page actually shows changes by role (see the sections below),
  // so the subhead explains the specific slice this signed-in user is
  // looking at, not a one-size-fits-all blurb.
  const dashboardGuidance = isSchoolAdmin
    ? "This overview tracks enrollment, staff, and this week's duty roster, plus billing and collections if you handle finance. Further down, the charts break students down by level, status, gender, and admission stage, and show staff by position and this year's admission trend — open any card's link for the fuller report."
    : isTeacher
      ? "This is your view of the classes and subjects you teach — today's attendance status, your attendance rate by class, and your average exam score by subject for the current term. Use the link below each chart to reach the full attendance and exam analytics."
      : canSeeFinance
        ? "This overview tracks billing coverage for the current term and your collection rate and trend over the last 30 days, alongside all-time totals billed and collected. Open a card's link for the full bill or payment analytics report."
        : null;

  const { data: years = [], isLoading: yearsLoading } = useQuery({
    queryKey: ['academic-years'],
    queryFn: fetchAcademicYears,
  });
  const { data: levels = [], isLoading: levelsLoading } = useQuery({
    queryKey: ['levels'],
    queryFn: fetchLevels,
  });

  // Students/staff lists are SCHOOL_ADMIN-only at the API layer, so these
  // queries (and the sections built on them) are gated the same way —
  // firing them for other roles would just 403.
  const { data: students = [], isLoading: studentsLoading } = useQuery({
    queryKey: ['students', 'all'],
    queryFn: () => fetchStudents(),
    enabled: isSchoolAdmin,
  });
  const { data: staff = [], isLoading: staffLoading } = useQuery({
    queryKey: ['staff', 'ACTIVE'],
    queryFn: () => fetchStaff('ACTIVE'),
    enabled: isSchoolAdmin,
  });

  // GET /duty-roster is SCHOOL_ADMIN-only at the API layer (same as
  // students/staff above), and returns every entry ever recorded — this
  // page narrows it down to just the current week client-side, same
  // convention DutyRosterPage.jsx already uses for its own filters.
  const { data: dutyRoster = [], isLoading: dutyRosterLoading } = useQuery({
    queryKey: ['duty-roster'],
    queryFn: fetchDutyRoster,
    enabled: isSchoolAdmin,
  });

  const currentYear = years.find((y) => y.isCurrent);
  const currentTermInfo = findCurrentTerm(years);

  const { data: billAnalytics, isLoading: billAnalyticsLoading } = useQuery({
    queryKey: ['bill-analytics', currentYear?.id, currentTermInfo?.term?.id],
    queryFn: () =>
      fetchBillAnalytics({
        academicYearId: currentYear.id,
        termId: currentTermInfo.term.id,
      }),
    enabled: canSeeFinance && !!currentYear && !!currentTermInfo,
  });
  const paymentRange = useMemo(() => ({ from: daysAgo(30), to: today() }), []);
  const { data: paymentAnalytics, isLoading: paymentAnalyticsLoading } =
    useQuery({
      queryKey: ['payment-analytics', paymentRange.from, paymentRange.to],
      queryFn: () => fetchPaymentAnalytics(paymentRange),
      enabled: canSeeFinance,
    });

  // Teacher-scoped: pre-filtered server-side to just the classes/subjects
  // this caller teaches (see attendance/service.js#getMyAttendanceAnalytics,
  // assessment/service.js#getMyExamAnalytics) — never the whole school.
  const { data: myAttendance, isLoading: myAttendanceLoading } = useQuery({
    queryKey: [
      'my-attendance-analytics',
      currentYear?.id,
      currentTermInfo?.term?.id,
    ],
    queryFn: () =>
      fetchMyAttendanceAnalytics({
        academicYearId: currentYear.id,
        termId: currentTermInfo.term.id,
      }),
    enabled: isTeacher && !!currentYear && !!currentTermInfo,
  });
  const { data: myExam, isLoading: myExamLoading } = useQuery({
    queryKey: ['my-exam-analytics', currentYear?.id, currentTermInfo?.term?.id],
    queryFn: () =>
      fetchMyExamAnalytics({
        academicYearId: currentYear.id,
        termId: currentTermInfo.term.id,
      }),
    enabled: isTeacher && !!currentYear && !!currentTermInfo,
  });

  // Soft-prompt reminder, not a lock — a class teacher can still use the
  // rest of the app if they haven't marked today's register yet, but this
  // surfaces it front-and-centre so it doesn't get forgotten. The scheduled
  // sweep (see backend jobs/scheduler.js) also nudges them via an in-app
  // notification later in the morning if it's still unmarked.
  const { data: myRegisterStatus } = useQuery({
    queryKey: ['my-register-status'],
    queryFn: fetchMyRegisterStatus,
    enabled: isTeacher,
  });
  const unmarkedClasses = (myRegisterStatus?.classes || []).filter(
    (c) => !c.marked,
  );

  const levelCounts = LEVEL_GROUPS.map(({ label, categories }) => ({
    category: label,
    count: levels.filter((l) => categories.includes(l.category)).length,
  }));

  const planLabel = PLAN_NAMES[user?.schoolPlanCode] || 'No plan yet';

  const studentStats = useMemo(() => {
    const activeStudents = students.filter((s) => s.status === 'ACTIVE');

    const statusCounts = new Map();
    students.forEach((s) =>
      statusCounts.set(s.status, (statusCounts.get(s.status) || 0) + 1),
    );

    const levelCountsMap = new Map();
    const stageCounts = { ENROLLED: 0, CLASS_ASSIGNED: 0, ADMITTED: 0 };
    let male = 0;
    let female = 0;
    activeStudents.forEach((s) => {
      if (s.gender === 'MALE') male += 1;
      else if (s.gender === 'FEMALE') female += 1;
      const levelName =
        s.currentClassAssignment?.Class?.Level?.name || 'Unassigned';
      levelCountsMap.set(levelName, (levelCountsMap.get(levelName) || 0) + 1);
      stageCounts[s.admissionStage] = (stageCounts[s.admissionStage] || 0) + 1;
    });

    // Last 12 calendar months, oldest first, keyed by admissionDate — same
    // "new admissions per month" signal a school would use to judge intake
    // growth/seasonality.
    const now = new Date();
    const months = [];
    for (let i = 11; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({
        key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
        label: formatMonthYear(d, { short: true }),
      });
    }
    const admissionsByMonth = new Map(months.map((m) => [m.key, 0]));
    students.forEach((s) => {
      if (!s.admissionDate) return;
      const key = String(s.admissionDate).slice(0, 7);
      if (admissionsByMonth.has(key))
        admissionsByMonth.set(key, admissionsByMonth.get(key) + 1);
    });

    return {
      activeTotal: activeStudents.length,
      male,
      female,
      byStatus: Object.entries(STATUS_LABELS)
        .map(([status, name]) => ({
          name,
          count: statusCounts.get(status) || 0,
        }))
        .filter((s) => s.count > 0),
      byLevel: [...levelCountsMap.entries()]
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count),
      byGender: [
        { name: 'Female', count: female },
        { name: 'Male', count: male },
      ].filter((g) => g.count > 0),
      byStage: Object.entries(STAGE_LABELS).map(([stage, name]) => ({
        name,
        count: stageCounts[stage] || 0,
      })),
      admissionsByMonth: months.map((m) => ({
        month: m.label,
        count: admissionsByMonth.get(m.key),
      })),
    };
  }, [students]);

  const staffStats = useMemo(() => {
    const byPositionMap = new Map();
    let teaching = 0;
    let nonTeaching = 0;
    staff.forEach((s) => {
      byPositionMap.set(s.position, (byPositionMap.get(s.position) || 0) + 1);
      if (s.staffType === 'TEACHING') teaching += 1;
      else nonTeaching += 1;
    });
    return {
      total: staff.length,
      teaching,
      nonTeaching,
      byPosition: [...byPositionMap.entries()]
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count),
      byType: [
        { name: 'Teaching', count: teaching },
        { name: 'Non-teaching', count: nonTeaching },
      ].filter((t) => t.count > 0),
    };
  }, [staff]);

  const weekDates = useMemo(() => getCurrentWeekDates(), []);
  const dutyRosterByDate = useMemo(() => {
    const map = new Map();
    dutyRoster.forEach((entry) => {
      if (!map.has(entry.date)) map.set(entry.date, []);
      map.get(entry.date).push(entry);
    });
    return map;
  }, [dutyRoster]);

  const billSummary = billAnalytics?.summary;
  const coveragePct =
    billSummary && billSummary.totalStudents > 0
      ? Math.round(
          (billSummary.billedStudents / billSummary.totalStudents) * 100,
        )
      : 0;

  const collection = paymentAnalytics?.collection;
  const collectionRate = collection?.collectionRatePercent ?? 0;

  const paymentTrendData = useMemo(
    () =>
      (paymentAnalytics?.trend || []).map((t) => ({
        date: formatDate(t.date),
        amount: toGHS(t.cumulativePesewas),
      })),
    [paymentAnalytics],
  );

  const myAttendanceByClass = useMemo(
    () =>
      (myAttendance?.byClass || []).map((c) => ({
        name: c.name,
        rate: c.attendanceRatePercent,
      })),
    [myAttendance],
  );

  const myScoreBySubject = useMemo(
    () =>
      (myExam?.bySubject || []).map((s) => ({
        name: s.name,
        average: s.averageScore,
      })),
    [myExam],
  );

  return (
    <div>
      <div className="dashboard-hero">
        <div className="dashboard-hero-icon" aria-hidden="true">
          <DashboardIcon />
        </div>
        <div className="dashboard-hero-body">
          <h2>Dashboard</h2>
          <p className="dashboard-subhead">
            Welcome back{user?.fullName ? `, ${user.fullName}` : ''}
            {roleLabel ? ` · ${roleLabel}` : ''}.
            {dashboardGuidance ? ` ${dashboardGuidance}` : ''}
          </p>
        </div>
      </div>

      {!isSchoolAdmin && !canSeeFinance && !isTeacher && (
        <p className="cell-muted dashboard-role-note">
          You have read-only access to this dashboard. Tools specific to your
          role are on the way.
        </p>
      )}

      {isTeacher && unmarkedClasses.length > 0 && (
        <div className="dashboard-alert-banner">
          <span>
            You haven&apos;t marked today&apos;s attendance register for{' '}
            {unmarkedClasses.map((c) => c.name).join(', ')}.
          </span>
          <Link to="/admin/attendance/register" className="dashboard-card-link">
            Mark register now
          </Link>
        </div>
      )}

      <div className="dashboard-grid">
        {isSchoolAdmin && (
          <div className="dashboard-card">
            <span className="dashboard-card-label">Subscription</span>
            <p className="dashboard-card-main">
              {planLabel} <span className="badge">{user?.schoolStatus}</span>
            </p>
            <p className="dashboard-card-meta">
              {user?.subscriptionExpiresAt
                ? `Renews ${formatDate(user.subscriptionExpiresAt)}`
                : 'No active subscription period'}
            </p>
            <Link to="/billing/choose-plan" className="dashboard-card-link">
              Manage plan
            </Link>
          </div>
        )}

        <div className="dashboard-card">
          <span className="dashboard-card-label">Academic year</span>
          {yearsLoading ? (
            <p className="dashboard-card-main">Loading…</p>
          ) : currentYear ? (
            <>
              <p className="dashboard-card-main">{currentYear.name}</p>
              <p className="dashboard-card-meta">
                {currentTermInfo
                  ? `Current term: ${currentTermInfo.term.name}`
                  : 'No current term set'}
              </p>
            </>
          ) : (
            <p className="dashboard-card-meta">No academic year set yet</p>
          )}
          {isSchoolAdmin && (
            <Link to="/admin/academic-years" className="dashboard-card-link">
              Manage academic years
            </Link>
          )}
        </div>

        <div className="dashboard-card">
          <span className="dashboard-card-label">Levels</span>
          <p className="dashboard-card-main">
            {levelsLoading ? 'Loading…' : `${levels.length} configured`}
          </p>
          <ul className="dashboard-level-counts">
            {levelCounts.map(({ category, count }) => (
              <li key={category}>
                <span>{category}</span>
                <span>{count}</span>
              </li>
            ))}
          </ul>
        </div>

        {isSchoolAdmin && (
          <div className="dashboard-card">
            <span className="dashboard-card-label">Students</span>
            <p className="dashboard-card-main">
              {studentsLoading ? 'Loading…' : studentStats.activeTotal}
            </p>
            <p className="dashboard-card-meta">
              {studentsLoading
                ? ''
                : `active · ${studentStats.male} male, ${studentStats.female} female`}
            </p>
            <Link
              to="/admin/students/directory"
              className="dashboard-card-link"
            >
              View directory
            </Link>
          </div>
        )}

        {isSchoolAdmin && (
          <div className="dashboard-card">
            <span className="dashboard-card-label">Staff</span>
            <p className="dashboard-card-main">
              {staffLoading ? 'Loading…' : staffStats.total}
            </p>
            <p className="dashboard-card-meta">
              {staffLoading
                ? ''
                : `${staffStats.teaching} teaching · ${staffStats.nonTeaching} non-teaching`}
            </p>
            <Link to="/admin/staff" className="dashboard-card-link">
              View staff
            </Link>
          </div>
        )}

        {isTeacher && currentYear && currentTermInfo && (
          <div className="dashboard-card">
            <span className="dashboard-card-label">
              My classes — attendance rate
            </span>
            <p className="dashboard-card-main">
              {myAttendanceLoading
                ? 'Loading…'
                : myAttendance?.noClasses
                  ? '—'
                  : `${myAttendance.summary.attendanceRatePercent}%`}
            </p>
            <p className="dashboard-card-meta">
              {myAttendanceLoading
                ? ''
                : myAttendance?.noClasses
                  ? 'Not a class teacher for any class'
                  : `${myAttendance.classes.map((c) => c.name).join(', ')} · this term`}
            </p>
            <Link
              to="/admin/attendance/my-analytics"
              className="dashboard-card-link"
            >
              Full attendance analytics
            </Link>
          </div>
        )}

        {isTeacher && currentYear && currentTermInfo && (
          <div className="dashboard-card">
            <span className="dashboard-card-label">
              My subjects — average score
            </span>
            <p className="dashboard-card-main">
              {myExamLoading
                ? 'Loading…'
                : myExam?.noAssignments
                  ? '—'
                  : myExam.summary.averageScore}
            </p>
            <p className="dashboard-card-meta">
              {myExamLoading
                ? ''
                : myExam?.noAssignments
                  ? 'Not assigned to teach any subject'
                  : `${myExam.summary.passRate}% pass rate · ${myExam.summary.totalConfirmedScores} scores this term`}
            </p>
            <Link
              to="/admin/assessment/my-analytics"
              className="dashboard-card-link"
            >
              Full exam analytics
            </Link>
          </div>
        )}

        {canSeeFinance && currentYear && currentTermInfo && (
          <div className="dashboard-card">
            <span className="dashboard-card-label">
              Billing coverage (this term)
            </span>
            <p className="dashboard-card-main">
              {billAnalyticsLoading ? 'Loading…' : `${coveragePct}%`}
            </p>
            <p className="dashboard-card-meta">
              {billAnalyticsLoading || !billSummary
                ? ''
                : `${billSummary.billedStudents} of ${billSummary.totalStudents} students billed`}
            </p>
          </div>
        )}

        {canSeeFinance && (
          <div className="dashboard-card gauge-card">
            <span className="dashboard-card-label">
              Collection rate (all-time)
            </span>
            <div className="gauge-value-row">
              <span className="gauge-value">
                {paymentAnalyticsLoading ? '—' : `${collectionRate}%`}
              </span>
            </div>
            <div className="gauge-track">
              <div
                className="gauge-fill"
                style={{
                  '--gauge-fill': Math.min(100, collectionRate) / 100,
                  background: categorical[0],
                }}
              />
            </div>
            {collection && (
              <div className="gauge-legend">
                <span>
                  {formatGHSWhole(toGHS(collection.allTimePaidPesewas))}{' '}
                  collected
                </span>
                <span>
                  {formatGHSWhole(toGHS(collection.allTimeBilledPesewas))}{' '}
                  billed
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {isSchoolAdmin && (
        <>
          <h3 className="dashboard-section-title">Students</h3>
          {studentsLoading ? (
            <p>Loading…</p>
          ) : students.length === 0 ? (
            <p className="cell-muted">No students enrolled yet.</p>
          ) : (
            <div className="chart-grid">
              <div className="chart-card">
                <h3>Active students by level</h3>
                {studentStats.byLevel.length === 0 ? (
                  <p className="cell-muted">No data.</p>
                ) : (
                  <CountBarChart
                    data={studentStats.byLevel}
                    chrome={chrome}
                    categorical={categorical}
                    unit="student"
                  />
                )}
              </div>
              <div className="chart-card">
                <h3>By status (all-time)</h3>
                <CountBarChart
                  data={studentStats.byStatus}
                  chrome={chrome}
                  categorical={categorical}
                  unit="student"
                />
              </div>
              <div className="chart-card">
                <h3>Gender split (active)</h3>
                {studentStats.byGender.length === 0 ? (
                  <p className="cell-muted">No data.</p>
                ) : (
                  <CountBarChart
                    data={studentStats.byGender}
                    chrome={chrome}
                    categorical={categorical}
                    unit="student"
                    labelWidth={80}
                  />
                )}
              </div>
              <div className="chart-card">
                <h3>Admission funnel (active)</h3>
                <CountBarChart
                  data={studentStats.byStage}
                  chrome={chrome}
                  categorical={categorical}
                  unit="student"
                  labelWidth={110}
                />
              </div>
              <div className="chart-card chart-card-wide">
                <h3>Admissions by month (last 12 months)</h3>
                <ResponsiveContainer width="100%" height={240}>
                  <AreaChart
                    data={studentStats.admissionsByMonth}
                    margin={{ left: 8, right: 16, top: 8 }}
                  >
                    <defs>
                      <linearGradient
                        id="dashboardEnrollmentTrendFill"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="0%"
                          stopColor={categorical[0]}
                          stopOpacity={0.35}
                        />
                        <stop
                          offset="100%"
                          stopColor={categorical[0]}
                          stopOpacity={0.02}
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} stroke={chrome.grid} />
                    <XAxis
                      dataKey="month"
                      tick={{ fill: chrome.tick, fontSize: 11 }}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: chrome.tick, fontSize: 12 }}
                    />
                    <Tooltip content={<CountTooltip unit="admission" />} />
                    <Area
                      type="monotone"
                      dataKey="count"
                      name="Admissions"
                      stroke={categorical[0]}
                      strokeWidth={2}
                      fill="url(#dashboardEnrollmentTrendFill)"
                      dot={{ r: 3, fill: categorical[0] }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          <h3 className="dashboard-section-title">Staff</h3>
          {staffLoading ? (
            <p>Loading…</p>
          ) : staff.length === 0 ? (
            <p className="cell-muted">No staff records yet.</p>
          ) : (
            <div className="chart-grid">
              <div className="chart-card chart-card-wide">
                <h3>Staff by position</h3>
                <CountBarChart
                  data={staffStats.byPosition}
                  chrome={chrome}
                  categorical={categorical}
                  unit="staff member"
                  labelWidth={150}
                />
              </div>
              <div className="chart-card">
                <h3>Teaching vs non-teaching</h3>
                <CountBarChart
                  data={staffStats.byType}
                  chrome={chrome}
                  categorical={categorical}
                  unit="staff member"
                  labelWidth={110}
                />
              </div>
            </div>
          )}

          <h3 className="dashboard-section-title">Duty Roster — This Week</h3>
          {dutyRosterLoading ? (
            <p>Loading…</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Day</th>
                    <th>Assignments</th>
                  </tr>
                </thead>
                <tbody>
                  {weekDates.map((day) => {
                    const entries = dutyRosterByDate.get(day.iso) || [];
                    return (
                      <tr
                        key={day.iso}
                        className={day.isToday ? 'row-active' : undefined}
                      >
                        <td>
                          {day.weekdayName}{' '}
                          {day.isToday && <span className="badge">Today</span>}
                          <div className="cell-muted">{day.dayLabel}</div>
                        </td>
                        <td>
                          {entries.length === 0 ? (
                            <span className="cell-muted">
                              No duties assigned
                            </span>
                          ) : (
                            <div className="dashboard-duty-chips">
                              {entries.map((entry) => (
                                <span key={entry.id} className="chip chip-blue">
                                  {entry.duty?.name || '—'}:{' '}
                                  {entry.Staff?.fullName || '—'}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="dashboard-section-links">
            <Link to="/admin/duty-roster" className="dashboard-card-link">
              Full duty roster →
            </Link>
          </p>
        </>
      )}

      {isTeacher && (
        <>
          <h3 className="dashboard-section-title">My Classes &amp; Subjects</h3>
          {!currentYear || !currentTermInfo ? (
            <p className="cell-muted">No current academic year/term set yet.</p>
          ) : myAttendanceLoading || myExamLoading ? (
            <p>Loading…</p>
          ) : myAttendance?.noClasses && myExam?.noAssignments ? (
            <p className="cell-muted">
              You aren&apos;t currently set as class teacher for any class or
              assigned to teach any subject.
            </p>
          ) : (
            <div className="chart-grid">
              <div className="chart-card">
                <h3>Attendance rate by class</h3>
                {myAttendance?.noClasses ? (
                  <p className="cell-muted">
                    Not a class teacher for any class.
                  </p>
                ) : myAttendanceByClass.length === 0 ? (
                  <p className="cell-muted">
                    No attendance recorded this term yet.
                  </p>
                ) : (
                  <ResponsiveContainer
                    width="100%"
                    height={Math.max(160, myAttendanceByClass.length * 42)}
                  >
                    <BarChart
                      data={myAttendanceByClass}
                      layout="vertical"
                      margin={{ left: 8, right: 40 }}
                    >
                      <CartesianGrid horizontal={false} stroke={chrome.grid} />
                      <XAxis
                        type="number"
                        domain={[0, 100]}
                        tick={{ fill: chrome.tick, fontSize: 12 }}
                      />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={120}
                        tick={{ fill: chrome.tick, fontSize: 12 }}
                      />
                      <Tooltip
                        content={<ValueTooltip suffix="%" />}
                        cursor={{ fill: chrome.grid }}
                      />
                      <Bar
                        dataKey="rate"
                        name="Attendance rate"
                        radius={[0, 4, 4, 0]}
                      >
                        {myAttendanceByClass.map((entry, i) => (
                          <Cell
                            key={entry.name}
                            fill={categorical[i % categorical.length]}
                          />
                        ))}
                        <LabelList
                          dataKey="rate"
                          position="right"
                          formatter={(v) => `${v}%`}
                          fill={chrome.tick}
                          fontSize={11}
                        />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
              <div className="chart-card">
                <h3>Average score by subject</h3>
                {myExam?.noAssignments ? (
                  <p className="cell-muted">
                    Not assigned to teach any subject.
                  </p>
                ) : myScoreBySubject.length === 0 ? (
                  <p className="cell-muted">
                    No confirmed exam scores this term yet.
                  </p>
                ) : (
                  <ResponsiveContainer
                    width="100%"
                    height={Math.max(160, myScoreBySubject.length * 42)}
                  >
                    <BarChart
                      data={myScoreBySubject}
                      layout="vertical"
                      margin={{ left: 8, right: 40 }}
                    >
                      <CartesianGrid horizontal={false} stroke={chrome.grid} />
                      <XAxis
                        type="number"
                        domain={[0, 100]}
                        tick={{ fill: chrome.tick, fontSize: 12 }}
                      />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={110}
                        tick={{ fill: chrome.tick, fontSize: 12 }}
                      />
                      <Tooltip
                        content={<ValueTooltip />}
                        cursor={{ fill: chrome.grid }}
                      />
                      <Bar
                        dataKey="average"
                        name="Average score"
                        fill={categorical[1]}
                        radius={[0, 4, 4, 0]}
                      >
                        <LabelList
                          dataKey="average"
                          position="right"
                          fill={chrome.tick}
                          fontSize={11}
                        />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          )}
          <p className="dashboard-section-links">
            <Link
              to="/admin/attendance/my-analytics"
              className="dashboard-card-link"
            >
              Full attendance analytics →
            </Link>
            {' · '}
            <Link
              to="/admin/assessment/my-analytics"
              className="dashboard-card-link"
            >
              Full exam analytics →
            </Link>
          </p>
        </>
      )}

      {canSeeFinance && (
        <>
          <h3 className="dashboard-section-title">Finance</h3>
          {paymentAnalyticsLoading ? (
            <p>Loading…</p>
          ) : (
            <div className="chart-grid">
              <div className="chart-card chart-card-wide">
                <h3>Collected over the last 30 days</h3>
                {paymentTrendData.length === 0 ? (
                  <p className="cell-muted">
                    No payments recorded in this period.
                  </p>
                ) : (
                  <ResponsiveContainer width="100%" height={240}>
                    <AreaChart
                      data={paymentTrendData}
                      margin={{ left: 8, right: 16, top: 8 }}
                    >
                      <defs>
                        <linearGradient
                          id="dashboardPaymentTrendFill"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="0%"
                            stopColor={categorical[1]}
                            stopOpacity={0.35}
                          />
                          <stop
                            offset="100%"
                            stopColor={categorical[1]}
                            stopOpacity={0.02}
                          />
                        </linearGradient>
                      </defs>
                      <CartesianGrid vertical={false} stroke={chrome.grid} />
                      <XAxis
                        dataKey="date"
                        tick={{ fill: chrome.tick, fontSize: 11 }}
                      />
                      <YAxis
                        tick={{ fill: chrome.tick, fontSize: 12 }}
                        tickFormatter={(v) => v.toLocaleString()}
                      />
                      <Tooltip content={<MoneyTooltip />} />
                      <Area
                        type="monotone"
                        dataKey="amount"
                        name="Cumulative collected"
                        stroke={categorical[1]}
                        strokeWidth={2}
                        fill="url(#dashboardPaymentTrendFill)"
                        dot={{ r: 3, fill: categorical[1] }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          )}
          <p className="dashboard-section-links">
            <Link
              to="/admin/financials/bill-analytics"
              className="dashboard-card-link"
            >
              Full bill analytics →
            </Link>
            {' · '}
            <Link
              to="/admin/financials/payment-analytics"
              className="dashboard-card-link"
            >
              Full payment analytics →
            </Link>
          </p>
        </>
      )}
    </div>
  );
}
