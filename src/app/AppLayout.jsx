import { createContext, useContext, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../store/AuthContext';
import { SchoolMarkIcon } from '../features/auth/icons';
import { fetchOpenIssueCount } from '../features/issues/api';
import { fetchNotifications } from '../features/notifications/api';
import { useCurrentAcademicPeriod } from '../features/academic/useCurrentAcademicPeriod';
import { CurrentPeriodBanner } from '../components/CurrentPeriodBanner';
import { ThemeToggle } from './ThemeToggle';
import { PageTransition } from './PageTransition';
import { isValidHexColor, getOnColor } from '../lib/colorContrast';

// System/access setup only — academic setup (years/classes/subjects/
// activities/grading) moved into ACADEMICS_PATHS below, and fee/discount
// setup moved into FINANCIALS_PATHS, so this residual group still reads as
// one coherent thing ("system configuration") rather than a catch-all.
const SETUP_PATHS = [
  '/admin/staff-duty',
  '/admin/user-access',
  '/admin/messaging-settings',
  '/admin/settings/payment-details',
  '/admin/billing/history',
  '/admin/data-import',
];

const STUDENT_PATHS = [
  '/admin/students/admission',
  '/admin/students/applicants',
  '/admin/students/enrollment',
  '/admin/students/directory',
  '/admin/students/class-lists',
  '/admin/students/yearbook',
  '/admin/students/id-cards',
  '/admin/students/class-assignment',
  '/admin/students/promotion',
  '/admin/students/graduation',
  '/admin/students/transfer-withdrawal',
];

// Everything academic in one place: curriculum setup, assessment/grading,
// attendance — previously split across Setup, a standalone Teacher
// Assignment link, and two separate Assessment/Attendance menus.
const ACADEMICS_PATHS = [
  '/admin/academic-years',
  '/admin/classes',
  '/admin/subjects',
  '/admin/setup/activities',
  '/admin/settings/grading',
  '/admin/teacher-assignments',
  '/admin/timetable-periods',
  '/admin/timetable',
  '/admin/assessment/classwork',
  '/admin/assessment/projects',
  '/admin/assessment/exam-scores',
  '/admin/assessment/activity-ratings',
  '/admin/assessment/activity-daily-log',
  '/admin/assessment/reports/mark-sheet',
  '/admin/assessment/subject-trend',
  '/admin/assessment/analytics',
  '/admin/assessment/my-analytics',
  '/admin/report-cards/generate',
  '/admin/attendance/register',
  '/admin/attendance/report',
  '/admin/attendance/daily-overview',
  '/admin/attendance/analytics',
  '/admin/attendance/my-analytics',
  '/admin/attendance/settings',
];

// Everything money-related in one place: billing, levies, expenses,
// accounting, payroll, fixed assets/budgets — previously six separate
// top-level menus plus two standalone links.
const FINANCIALS_PATHS = [
  '/admin/financials/billing',
  '/admin/financials/bills',
  '/admin/financials/bill-analytics',
  '/admin/financials/fee-payments',
  '/admin/financials/payment-analytics',
  '/admin/financials/reports/bills',
  '/admin/financials/reports/payments',
  '/admin/financials/reports/student-statement',
  '/admin/financials/reports/debtors',
  '/admin/financials/reports/admission-payments',
  '/admin/levies',
  '/admin/expenses',
  '/admin/inventory',
  '/admin/inventory-items',
  '/admin/accounting/chart-of-accounts',
  '/admin/accounting/cash-accounts',
  '/admin/accounting/bank-transactions',
  '/admin/accounting/bank-reconciliation',
  '/admin/accounting/journal-entries',
  '/admin/accounting/statements',
  '/admin/accounting/ap-aging',
  '/admin/accounting/reversals-report',
  '/admin/payroll/staff-salary',
  '/admin/payroll/runs',
  '/admin/payroll/statutory-remittances',
  '/admin/payroll/statutory-settings',
  '/admin/payroll/analytics',
  '/admin/fixed-assets',
  '/admin/budgets',
  '/admin/fees',
  '/admin/expense-items',
  '/admin/settings/sibling-discount',
];

const MESSAGING_PATHS = [
  '/admin/messaging/compose',
  '/admin/messaging/history',
];

const INCIDENT_PATHS = [
  '/admin/incidents',
  '/admin/incidents/analytics',
];
const HEALTH_PATHS = [
  '/admin/health',
  '/admin/health/analytics',
];
const STAFF_PATHS = [
  '/admin/staff',
  '/admin/staff/separations',
  '/admin/staff/list-report',
  '/admin/staff/attrition-report',
];
const TRANSPORT_PATHS = [
  '/admin/transport/vehicles',
  '/admin/transport/routes',
  '/admin/transport/live',
  '/admin/transport/subscriptions',
  '/admin/transport/roster',
  '/admin/transport/pickup-records',
  '/admin/transport/pickup-report',
  '/admin/transport/dropoff-recording',
  '/admin/transport/dropoff-report',
  '/admin/transport/dropoff-history',
  '/admin/transport/dropoff-analytics',
  '/admin/transport/driver-activity',
  '/admin/transport/billing',
  '/admin/transport/payments',
  '/admin/transport/debtors',
  '/admin/transport/statement',
];
const GATE_LOG_PATHS = [
  '/admin/gate-log/today',
  '/admin/gate-log/daily-report',
  '/admin/gate-log/settings',
];

// Best-effort initials for the topbar avatar — first letters of up to the
// first two words of a full name, falling back to the email's first
// character when a school hasn't recorded one (platform accounts, etc.).
export function getInitials(fullName, email) {
  if (fullName?.trim()) {
    return fullName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase();
  }
  return email?.[0]?.toUpperCase() || '?';
}

export function NotificationIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M6 9.5a6 6 0 0 1 12 0c0 4 1.5 5.5 2 6.5H4c.5-1 2-2.5 2-6.5Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M10 19a2 2 0 0 0 4 0" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function DashboardIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="3.5" width="7.5" height="7.5" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
      <rect x="13" y="3.5" width="7.5" height="4.5" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
      <rect x="13" y="11.5" width="7.5" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
      <rect x="3.5" y="14" width="7.5" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function CalendarIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="5" width="17" height="16" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function ClassesIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="4.5" width="17" height="13" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M8 20.5h8M12 17.5v3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function SubjectsIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5 4.5h11.5A2.5 2.5 0 0 1 19 7v13H7.5A2.5 2.5 0 0 1 5 17.5v-13Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M5 17.5A2.5 2.5 0 0 1 7.5 15H19" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function StaffIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="7.5" r="3.5" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M4.5 20c0-4.1 3.4-7 7.5-7s7.5 2.9 7.5 7"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ImportIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 3.5v11m0 0-3.5-3.5M12 14.5 15.5 11"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M5 15.5V18a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function DutyIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 3.5 19 6.5v5c0 5-3 8-7 9-4-1-7-4-7-9v-5l7-3Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M12 8v4.5l3 2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function RosterIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="4.5" width="17" height="16" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3.5 9.5h17" stroke="currentColor" strokeWidth="1.6" />
      <path d="M7.5 3v3M16.5 3v3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M7.5 13.5h3M7.5 16.5h6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function AssignmentIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="5" y="4" width="14" height="17" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M9 3.5h6a1 1 0 0 1 1 1V6H8V4.5a1 1 0 0 1 1-1Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M8.5 12.5l2 2 4-4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function BuildingsIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="9" width="7" height="12" rx="1" stroke="currentColor" strokeWidth="1.6" />
      <rect x="14" y="3" width="7" height="18" rx="1" stroke="currentColor" strokeWidth="1.6" />
      <path d="M6 13h1M6 17h1M17 7h1M17 11h1M17 15h1" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function UsersIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="9" cy="8" r="3.2" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M3 19.5c0-3.2 2.7-5.5 6-5.5s6 2.3 6 5.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M15.5 5.3c1.6.5 2.7 1.9 2.7 3.5 0 1.6-1.1 3-2.7 3.5M18.5 14.5c2 .6 3.5 2.4 3.5 4.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ShieldIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 3.5 19 6.5v5c0 5-3 8-7 9-4-1-7-4-7-9v-5l7-3Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M9.2 12.2l1.8 1.8 3.8-3.8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function StudentIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 4 3 8.5 12 13l9-4.5L12 4Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M7 11v4.5c0 1.7 2.2 3 5 3s5-1.3 5-3V11" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M20 9.5v5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function AdmissionFlowIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="5" cy="12" r="2.3" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="12" cy="6" r="2.3" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="19" cy="12" r="2.3" stroke="currentColor" strokeWidth="1.6" />
      <path d="M7.2 11 10 7.5M14 7.5l2.8 3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M7.5 13.2 16.5 18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="12" cy="19.5" r="2.3" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function EnrollmentIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="9.5" cy="7.5" r="3.2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3.5 19.5c0-3.2 2.7-5.5 6-5.5s6 2.3 6 5.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M18 8v6M15 11h6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function DirectoryIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="4" y="3.5" width="16" height="17" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M8 8.5h8M8 12h8M8 15.5h5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function YearbookIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 6.5c-1.6-1.3-3.8-2-6.5-2-.8 0-1.5.7-1.5 1.5v11c0 .8.7 1.5 1.5 1.5 2.7 0 4.9.7 6.5 2" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M12 6.5c1.6-1.3 3.8-2 6.5-2 .8 0 1.5.7 1.5 1.5v11c0 .8-.7 1.5-1.5 1.5-2.7 0-4.9.7-6.5 2z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M12 6.5v14" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function IdCardIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="8.5" cy="11" r="1.8" stroke="currentColor" strokeWidth="1.4" />
      <path d="M5.5 15.5c0.5-1.7 1.8-2.5 3-2.5s2.5 0.8 3 2.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M14 10h5M14 13h5M14 16h3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function GateIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 21V6.5L12 3l8 3.5V21" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M4 21h16M9 21v-7h6v7" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M9 12.5h6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function PromotionIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 16.5 10 10l4 4 6-7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M14.5 6.5H20v5.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function GraduationIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M2 9.5 12 5l10 4.5-10 4.5-10-4.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6 11.5v4c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5v-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M20 10v5.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function TransferIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 8h13M13 4l4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M20 16H7M11 12l-4 4 4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SetupIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M19.4 13.5a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V19.5a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1.08-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H4.5a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1.08 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H10a1.65 1.65 0 0 0 1-1.51V4.5a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V10a1.65 1.65 0 0 0 1.51 1h.09a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ReceiptIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M9 8h6M9 12h6M9 16h3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function AnalyticsIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 20V10M12 20V4M20 20v-7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function FeesIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M12 7v10M14.8 9.5c0-1.1-1.2-2-2.8-2s-2.8.9-2.8 2 1.2 1.7 2.8 2 2.8.9 2.8 2-1.2 2-2.8 2-2.8-.9-2.8-2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function FinancialsIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="6" width="17" height="13" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3.5 10h17" stroke="currentColor" strokeWidth="1.6" />
      <path d="M7 14h4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function LeviesIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 5.5h13l3 3-9.5 9.5-6.5-6.5V5.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="9" cy="10" r="1.4" fill="currentColor" />
    </svg>
  );
}

export function ExpensesIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="4.5" width="17" height="15" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M7.5 9h9M7.5 12.5h9M7.5 16h5.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function InventoryIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M3.5 8.5 12 4l8.5 4.5v7L12 20l-8.5-4.5v-7Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M3.5 8.5 12 13l8.5-4.5M12 13v7" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

export function AccountingIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3v18M7 7.5c0-1.5 1.8-2.5 4-2.5s4 1 4 2.5-1.8 2.5-4 2.5-4 1-4 2.5 1.8 2.5 4 2.5 4-1 4-2.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function PayrollIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="5.5" width="17" height="13" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="2.5" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function FixedAssetsIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 10l8-5.5 8 5.5v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-9Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M9 20v-6h6v6" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

export function BudgetIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3v3M12 18v3M4.5 12h3M16.5 12h3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="12" cy="12" r="5.5" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function MessagingIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 6.5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-4 3.5V17.5H6a2 2 0 0 1-2-2v-9Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AnnouncementIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M3 10v4a1 1 0 0 0 1 1h2l4.5 4V5L6 9H4a1 1 0 0 0-1 1Zm14.5-3a5 5 0 0 1 0 10M15 9.5a2.5 2.5 0 0 1 0 5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function NewsletterIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 5.5A1.5 1.5 0 0 1 5.5 4H15a1.5 1.5 0 0 1 1.5 1.5V18a1.5 1.5 0 0 0 1.5 1.5H7a3 3 0 0 1-3-3Zm12.5-1.5H18a1.5 1.5 0 0 1 1.5 1.5v11a1.5 1.5 0 0 1-1.5 1.5M7.5 8h6M7.5 11.5h6M7.5 15h3"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function BirthdayIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 20v-6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v6M4 20h16M4 16h16M8 12V8m4 4V8m4 4V8M8 8s.5-1.5-.5-2.5M12 8s-1-1.5 0-3M16 8s.5-1.5-.5-2.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function HealthIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 21s-7.5-4.6-10-9.3C.5 8.4 2.3 5 5.6 5c1.9 0 3.4 1 4.4 2.5C11 6 12.5 5 14.4 5c3.3 0 5.1 3.4 3.6 6.7C19.5 16.4 12 21 12 21Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M9 11h2.2l1-2 1.6 3.6 1-1.6H16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IssueIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 3 2 20h20L12 3Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M12 10v4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="12" cy="17" r="0.9" fill="currentColor" />
    </svg>
  );
}

export function AttendanceIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="4.5" width="17" height="16" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3.5 9.5h17" stroke="currentColor" strokeWidth="1.6" />
      <path d="M7.5 3v3M16.5 3v3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M8 14.5l2 2 5-5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function AssessmentIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 19V5a1 1 0 0 1 1-1h11l4 4v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M8 12h8M8 16h5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M16 4v3a1 1 0 0 0 1 1h3" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

export function TransportIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 16V7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4 16h16v1.5a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1V17M6 18.5a1 1 0 0 1-1-1V16M4 11h16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="8" cy="18.5" r="1.4" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="16" cy="18.5" r="1.4" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function TimetableIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="4.5" width="17" height="16" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3.5 9.5h17M9 4.5v16" stroke="currentColor" strokeWidth="1.6" />
      <path d="M7.5 3v3M16.5 3v3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

// --- Sub-item icons ---------------------------------------------------
// The icons below exist so every NavLink inside a given NavGroup is
// visually distinct from its siblings in that same group (icons are still
// reused freely *across* different groups, since those items are never
// siblings of one another). Grouped loosely by concept family — money,
// documents/reports, charts, people, transport/location, schedule.

export function TrendUpIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 16l5-5 3 3 7-8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M15 6h4v4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function TrendDownIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 8l5 5 3-3 7 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M15 18h4v-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CardIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="6" width="18" height="13" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3 10.5h18" stroke="currentColor" strokeWidth="1.6" />
      <path d="M6.5 15h4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function PieChartIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3.5a8.5 8.5 0 1 1-8.5 8.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M12 3.5V12h8.5" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

export function DocumentCheckIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 3.5h9l4 4V20a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M9 13.5l2 2 4-4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function DocumentChartIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 3.5h9l4 4V20a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M8.5 17v-3M12 17v-5M15.5 17v-2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function LedgerIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 6.5c-1.8-1.3-4.3-2-7-2v13c2.7 0 5.2.7 7 2 1.8-1.3 4.3-2 7-2V4.5c-2.7 0-5.2.7-7 2Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M12 6.5V19.5" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function PersonAlertIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="9" cy="8" r="3.2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3 19.5c0-3.2 2.7-5.5 6-5.5s6 2.3 6 5.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M18 8v4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="18" cy="15" r="1" fill="currentColor" />
    </svg>
  );
}

export function AdmissionReceiptIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 3h9l4 4v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="10.5" cy="11" r="1.8" stroke="currentColor" strokeWidth="1.6" />
      <path d="M8 17c.5-1.8 1.8-2.5 2.5-2.5s2 .7 2.5 2.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function WalletIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M3.5 7.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-9Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M15.5 12h3v3h-3a1.5 1.5 0 0 1 0-3Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

export function ClipboardCheckIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="4.5" y="5" width="12" height="15" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M8 4.5h5a1 1 0 0 1 1 1V7H8V5.5a1 1 0 0 1 1-1Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M15.5 15.5l2 2 3.5-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ClipboardIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="5" y="4" width="14" height="17" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M9 3.5h6a1 1 0 0 1 1 1V6H8V4.5a1 1 0 0 1 1-1Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M8.5 12h7M8.5 15.5h5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function CoinsIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="9" cy="9.5" r="5.5" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="15" cy="14.5" r="5.5" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function CashIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="2.5" y="6.5" width="19" height="11" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="2.3" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function GaugeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 16a8 8 0 1 1 16 0" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M12 16l4-5.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="12" cy="16" r="1.2" fill="currentColor" />
    </svg>
  );
}

export function FolderIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M3.5 6.5a1 1 0 0 1 1-1H10l2 2h7.5a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1v-12Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

export function BankIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M3 9.5 12 4l9 5.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4.5 9.5v9M9 9.5v9M15 9.5v9M19.5 9.5v9M3 20h18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function SwapIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 8h13m0 0-3.5-3.5M17 8l-3.5 3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M20 16H7m0 0 3.5-3.5M7 16l3.5 3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ScaleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3.5v17M7 20.5h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M4 7.5h6M14 7.5h6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M4 7.5 1.5 12.5a2.7 2.7 0 0 0 5 0L4 7.5ZM20 7.5l-2.5 5a2.7 2.7 0 0 0 5 0L20 7.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

export function NotebookIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="5.5" y="3" width="14" height="18" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M5.5 7h-2M5.5 11h-2M5.5 15h-2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M9.5 11h6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function MoneyDocIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 3.5h9l4 4V20a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M12 10.5v6M13.8 12.2c0-.7-.8-1.3-1.8-1.3s-1.8.6-1.8 1.3.8 1.1 1.8 1.3 1.8.6 1.8 1.3-.8 1.3-1.8 1.3-1.8-.6-1.8-1.3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function ClockDocIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 3.5h8l4.5 4.5V20a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="12.5" cy="14" r="3.3" stroke="currentColor" strokeWidth="1.6" />
      <path d="M12.5 12.2v1.8l1.3 1" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function UndoIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 11 9 7M5 11l4 4M5 11h9a5.5 5.5 0 1 1 0 11h-2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function PlayCircleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M10 8.5l6 3.5-6 3.5v-7Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

export function InfoIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M12 11v5.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="12" cy="7.8" r="1" fill="currentColor" />
    </svg>
  );
}

export function SendIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M21 3 3 10.5l7.5 3L14 21l3-9L21 3Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M10.5 13.5 21 3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function PeopleChartIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="8" cy="6.5" r="2.7" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3 15.5c0-2.6 2.2-4.5 5-4.5s5 1.9 5 4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M15 21v-4M18.5 21v-7M22 21v-2.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function TagIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M11.5 3.5H19a1.5 1.5 0 0 1 1.5 1.5v7.5a1.5 1.5 0 0 1-.44 1.06l-8.5 8.5a1.5 1.5 0 0 1-2.12 0l-6-6a1.5 1.5 0 0 1 0-2.12l8.5-8.5a1.5 1.5 0 0 1 1.06-.44Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="15.5" cy="8.5" r="1.3" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function TagMinusIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M11.5 3.5H19a1.5 1.5 0 0 1 1.5 1.5v7.5a1.5 1.5 0 0 1-.44 1.06l-8.5 8.5a1.5 1.5 0 0 1-2.12 0l-6-6a1.5 1.5 0 0 1 0-2.12l8.5-8.5a1.5 1.5 0 0 1 1.06-.44Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M13.8 8.5h3.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function BoxIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="4" y="7.5" width="16" height="12" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M4 7.5 8 4h8l4 3.5" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M12 7.5v12" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function PercentIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M19 5 5 19" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="7" cy="7" r="2.5" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="17" cy="17" r="2.5" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function GridIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="3.5" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.6" />
      <rect x="14.5" y="3.5" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.6" />
      <rect x="3.5" y="14.5" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.6" />
      <rect x="14.5" y="14.5" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function PuzzleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M9 4.5h4v2.3a1.7 1.7 0 0 0 3.4 0V4.5H19a1 1 0 0 1 1 1v3.6a1.7 1.7 0 0 0 0 3.4V16a1 1 0 0 1-1 1h-3.1a1.7 1.7 0 0 0-3.4 0V19H9a1 1 0 0 1-1-1v-3.6a1.7 1.7 0 0 0 0-3.4V5.5a1 1 0 0 1 1-1Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

export function PencilIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 20l1-4.5L15.5 5A2 2 0 0 1 18.3 5l.7.7A2 2 0 0 1 19 8.5L8.5 19 4 20Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M13.5 6.5 17.5 10.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function LightbulbIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M9 18h6M10 21h4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M12 3.5a6.5 6.5 0 0 0-3.5 12c.6.4 1 1.1 1 1.8V18h5v-.7c0-.7.4-1.4 1-1.8a6.5 6.5 0 0 0-3.5-12Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

export function ExamPaperIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 3.5h9l4 4V20a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <rect x="8" y="11.5" width="2.2" height="2.2" rx="0.4" stroke="currentColor" strokeWidth="1.6" />
      <path d="M11.5 12.6h4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="8" y="15.2" width="2.2" height="2.2" rx="0.4" stroke="currentColor" strokeWidth="1.6" />
      <path d="M11.5 16.3h4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function StarIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3.5l2.6 5.6 6 .7-4.5 4.1 1.2 6-5.3-3-5.3 3 1.2-6-4.5-4.1 6-.7L12 3.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

export function DiaryIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="4.5" y="3.5" width="15" height="17" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M17 3.5v6l-2-1.5-2 1.5v-6" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M7.5 14h5M7.5 17h7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function MarkSheetIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="4.5" width="17" height="15" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3.5 9.5h17M3.5 14.5h17M10 4.5v15M15.5 4.5v15" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function UserChartIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="8.5" cy="7" r="3" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3.5 19c0-3 2.2-5.2 5-5.2s5 2.2 5 5.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M16 19v-3M18.5 19v-5.5M21 19v-2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function CertificateIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="4" width="18" height="12" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="12" cy="10" r="2.6" stroke="currentColor" strokeWidth="1.6" />
      <path d="M9.5 19.5 10.5 16M14.5 19.5 13.5 16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function EyeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M2.5 12S5.8 5.5 12 5.5 21.5 12 21.5 12 18.2 18.5 12 18.5 2.5 12 2.5 12Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="12" cy="12" r="2.7" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function TrashIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M10 11v6M14 11v6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function PrinterIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 9V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v5" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <rect x="3" y="9" width="18" height="8" rx="1.2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M6 14h12v6a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-6Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

export function CheckIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 12.5 9.5 17 19 6.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function UserCheckIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="9" cy="8" r="3.2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3.5 19.5c0-3.2 2.7-5.5 5.5-5.5s5.5 2.3 5.5 5.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M16 13.5l1.8 1.8 3.2-3.6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CalendarChartIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="5" width="17" height="16" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M8 17.5v-3M12 17.5v-5M16 17.5v-2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function RouteIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="5" cy="18.5" r="2" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="19" cy="5.5" r="2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M6.5 17 17.5 7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="2.5 2.5" />
    </svg>
  );
}

export function LivePinIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 21s6-5.5 6-10.5a6 6 0 0 0-12 0C6 15.5 12 21 12 21Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="12" cy="10.5" r="1.6" fill="currentColor" />
      <path d="M3.5 10.5a8.5 8.5 0 0 1 1-4M20.5 10.5a8.5 8.5 0 0 0-1-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function RepeatIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 8.5A7 7 0 0 1 18.5 6.5M19 4v3.5h-3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M19 15.5A7 7 0 0 1 5.5 17.5M5 20v-3.5h3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function InboxDownIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 12h4l1.5 2.5h5L16 12h4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4 12V6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v6M4 12v5a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

export function LocationArrowIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 21s6-5.5 6-10.5a6 6 0 0 0-12 0C6 15.5 12 21 12 21Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M9.5 10.5 12 8l2.5 2.5M12 8.5V14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function HistoryIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="13" r="7.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M12 9v4.5l3 2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6 4.5 3.5 7M3.5 7 6 9.2M3.5 7h4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ActivityPulseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M3 12h4l2-6 4 12 2-6h6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function PersonExitIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="9" cy="8" r="3.2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3.5 19.5c0-3.2 2.7-5.5 5.5-5.5 1 0 2 .3 2.8.8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M15 12h6m0 0-2.5-2.5M21 12l-2.5 2.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function MenuIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 6.5h16M4 12h16M4 17.5h16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function CloseIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function ChevronIcon({ open }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`app-nav-group-chevron${open ? ' open' : ''}`}
    >
      <path d="M9 6l6 6-6 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SidebarCollapseIcon({ collapsed }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      style={{ transform: collapsed ? 'rotate(180deg)' : 'none' }}
    >
      <path d="M15 6l-6 6 6 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// A non-interactive caption inside an open nav group's item list — used to
// break a large merged menu (Academics, Financials) into recognizable
// sub-sections without introducing a second level of expand/collapse.
function SectionLabel({ children }) {
  return <div className="app-nav-section-label">{children}</div>;
}

export function LogoutIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// Whether the sidebar is showing icons only (desktop collapse toggle) —
// read by NavGroup and every standalone nav link so a click on a group
// while collapsed can expand the sidebar back out instead of silently
// doing nothing (there's nowhere for a group's items to render while
// narrow). Default matches AppLayout's own initial state below.
const SidebarCollapseContext = createContext({ collapsed: false, setCollapsed: () => {} });

// Shared shell for every collapsible sidebar menu: derives open/active state
// from whether the current route falls under `paths`, and stays manually
// toggleable afterward (see `open`'s derivation) so a click can close a
// group whose own page you're still on. Previously each of the 9 groups
// below reimplemented this same state + toggle-button markup verbatim.
function NavGroup({ paths, icon, label, children }) {
  const location = useLocation();
  const { collapsed, setCollapsed } = useContext(SidebarCollapseContext);
  const isChildActive = paths.some((path) => location.pathname.startsWith(path));
  const [manualOpen, setManualOpen] = useState(null);
  const open = manualOpen === null ? isChildActive : manualOpen;

  const handleClick = () => {
    if (collapsed) {
      // Nowhere to render the item list while narrow — expand the whole
      // sidebar back out and open this group, rather than a no-op click.
      setCollapsed(false);
      setManualOpen(true);
    } else {
      setManualOpen(!open);
    }
  };

  return (
    <div className="app-nav-group">
      <button
        type="button"
        className={`app-nav-group-toggle${isChildActive ? ' active' : ''}`}
        onClick={handleClick}
        aria-expanded={open}
        aria-label={label}
        title={collapsed ? label : undefined}
      >
        {icon}
        <span className="app-nav-label">{label}</span>
        <ChevronIcon open={open} />
      </button>
      {open && !collapsed && <div className="app-nav-group-items">{children}</div>}
    </div>
  );
}

function StudentNavGroup() {
  const { hasModuleAccess } = useAuth();
  const canManage = hasModuleAccess('students', 'MANAGE');

  return (
    <NavGroup paths={STUDENT_PATHS} icon={<span className="app-nav-icon"><StudentIcon /></span>} label="Student">
      {canManage && (
        <>
          <NavLink to="/admin/students/admission">
            <AdmissionFlowIcon />
            Admission
          </NavLink>
          <NavLink to="/admin/students/applicants">
            <EnrollmentIcon />
            Applicants
          </NavLink>
          <NavLink to="/admin/students/enrollment">
            <EnrollmentIcon />
            Enrollment
          </NavLink>
        </>
      )}
      <NavLink to="/admin/students/directory">
        <DirectoryIcon />
        Directory
      </NavLink>
      <NavLink to="/admin/students/class-lists">
        <RosterIcon />
        Class List
      </NavLink>
      <NavLink to="/admin/students/yearbook">
        <YearbookIcon />
        Yearbook
      </NavLink>
      <NavLink to="/admin/students/id-cards">
        <IdCardIcon />
        ID Cards
      </NavLink>
      {canManage && (
        <>
          <NavLink to="/admin/students/class-assignment">
            <ClassesIcon />
            Class Allocation
          </NavLink>
          <NavLink to="/admin/students/promotion">
            <PromotionIcon />
            Promotion
          </NavLink>
          <NavLink to="/admin/students/graduation">
            <GraduationIcon />
            Graduation
          </NavLink>
          <NavLink to="/admin/students/transfer-withdrawal">
            <TransferIcon />
            Transfer / Withdrawal
          </NavLink>
        </>
      )}
    </NavGroup>
  );
}

function SetupNavGroup() {
  const { hasRole, hasModuleAccess } = useAuth();
  const isSchoolAdmin = hasRole('SCHOOL_ADMIN');

  return (
    <NavGroup paths={SETUP_PATHS} icon={<span className="app-nav-icon"><SetupIcon /></span>} label="Setup">
      {hasModuleAccess('duties', 'MANAGE') && (
        <NavLink to="/admin/staff-duty">
          <DutyIcon />
          Staff Duty
        </NavLink>
      )}
      {isSchoolAdmin && (
        <NavLink to="/admin/user-access">
          <ShieldIcon />
          User Access
        </NavLink>
      )}
      {hasModuleAccess('schoolSettings', 'MANAGE') && (
        <NavLink to="/admin/messaging-settings">
          <MessagingIcon />
          School Settings
        </NavLink>
      )}
      {hasModuleAccess('schoolSettings', 'MANAGE') && (
        <NavLink to="/admin/settings/payment-details">
          <BankIcon />
          Payment Details
        </NavLink>
      )}
      {isSchoolAdmin && (
        <NavLink to="/admin/billing/history">
          <ReceiptIcon />
          Payment History
        </NavLink>
      )}
      {hasModuleAccess('dataImport', 'MANAGE') && (
        <NavLink to="/admin/data-import">
          <ImportIcon />
          Bulk Data Import
        </NavLink>
      )}
    </NavGroup>
  );
}

// Merges the previous Financials/Levies/Expenses/Accounting/Payroll menus
// plus the standalone Fixed Assets/Budgets links and the fee/discount setup
// items into one "Financials" menu, sectioned internally so it still reads
// as distinct areas rather than one long list. Each section keeps exactly
// the role gate it had before the merge, so visibility per role is
// unchanged — only the outer container is now shared.
function FinancialsNavGroup() {
  const { hasRole, hasModuleAccess } = useAuth();
  const isSchoolAdmin = hasRole('SCHOOL_ADMIN');
  const canSeeBilling = hasModuleAccess('billing');
  const canSeeLevies = hasModuleAccess('levies');
  const canSeeExpenses = hasModuleAccess('expenses');
  const canSeePettyCash = hasModuleAccess('pettyCash');
  const canSeeInventory = hasModuleAccess('inventory');
  const canSeeAccounting = hasModuleAccess('accounting');
  const canSeeAssetsBudgets = hasModuleAccess('fixedAssets') || hasModuleAccess('budgeting');
  const canSeePayroll = hasModuleAccess('payroll');
  const canPayPayroll = hasModuleAccess('payroll', 'MANAGE');
  const canSeeSetupItems = isSchoolAdmin || hasModuleAccess('feesSetup', 'MANAGE') || hasModuleAccess('schoolSettings', 'MANAGE');

  return (
    <NavGroup paths={FINANCIALS_PATHS} icon={<span className="app-nav-icon"><FinancialsIcon /></span>} label="Financials">
      {canSeeBilling && (
            <>
              <SectionLabel>Billing</SectionLabel>
              <NavLink to="/admin/financials/billing" end>
                <FeesIcon />
                Billing
              </NavLink>
              <NavLink to="/admin/financials/bills">
                <ReceiptIcon />
                View confirmed bills
              </NavLink>
              <NavLink to="/admin/financials/bill-analytics">
                <TrendUpIcon />
                Bill analytics
              </NavLink>
              <NavLink to="/admin/financials/fee-payments">
                <CardIcon />
                Fee Payments
              </NavLink>
              <NavLink to="/admin/financials/payment-analytics">
                <PieChartIcon />
                Payment Analytics
              </NavLink>
              <NavLink to="/admin/financials/reports/bills">
                <DocumentCheckIcon />
                Bills Report
              </NavLink>
              <NavLink to="/admin/financials/reports/payments">
                <DocumentChartIcon />
                Payments Report
              </NavLink>
              <NavLink to="/admin/financials/reports/student-statement">
                <LedgerIcon />
                Student Statement
              </NavLink>
              <NavLink to="/admin/financials/reports/debtors">
                <PersonAlertIcon />
                Debtors Report
              </NavLink>
              <NavLink to="/admin/financials/reports/admission-payments">
                <AdmissionReceiptIcon />
                Admission Payments Report
              </NavLink>
            </>
          )}
          {canSeeLevies && (
            <>
              <SectionLabel>Levies</SectionLabel>
              <NavLink to="/admin/levies" end>
                <LeviesIcon />
                Setup
              </NavLink>
              <NavLink to="/admin/levies/collect">
                <WalletIcon />
                Collect Payments
              </NavLink>
              <NavLink to="/admin/levies/reports/payments">
                <ClipboardCheckIcon />
                Collections Report
              </NavLink>
            </>
          )}
          {canSeeExpenses && (
            <>
              <SectionLabel>Expenses</SectionLabel>
              <NavLink to="/admin/expenses" end>
                <ExpensesIcon />
                Requests
              </NavLink>
              <NavLink to="/admin/expenses/analytics">
                <TrendDownIcon />
                Analytics
              </NavLink>
              <NavLink to="/admin/expenses/report">
                <ClipboardIcon />
                Report
              </NavLink>
            </>
          )}
          {canSeePettyCash && (
            <>
              <NavLink to="/admin/accounting/petty-cash">
                <CoinsIcon />
                Petty Cash
              </NavLink>
              <NavLink to="/admin/accounting/petty-cash/report">
                <CashIcon />
                Petty Cash Report
              </NavLink>
            </>
          )}
          {canSeeInventory && (
            <>
              <SectionLabel>Inventory</SectionLabel>
              <NavLink to="/admin/inventory" end>
                <InventoryIcon />
                Requests
              </NavLink>
              <NavLink to="/admin/inventory/analytics">
                <GaugeIcon />
                Analytics
              </NavLink>
              <NavLink to="/admin/inventory/report">
                <FolderIcon />
                Report
              </NavLink>
            </>
          )}
          {canSeeAccounting && (
            <>
              <SectionLabel>Accounting</SectionLabel>
              <NavLink to="/admin/accounting/chart-of-accounts">
                <AccountingIcon />
                Chart of Accounts
              </NavLink>
              <NavLink to="/admin/accounting/cash-accounts">
                <BankIcon />
                Cash &amp; Bank Accounts
              </NavLink>
              <NavLink to="/admin/accounting/bank-transactions">
                <SwapIcon />
                Bank Deposits &amp; Withdrawals
              </NavLink>
              <NavLink to="/admin/accounting/bank-reconciliation">
                <ScaleIcon />
                Bank Reconciliation
              </NavLink>
              <NavLink to="/admin/accounting/journal-entries">
                <NotebookIcon />
                Journal Entries
              </NavLink>
              <NavLink to="/admin/accounting/statements">
                <MoneyDocIcon />
                Financial Statements
              </NavLink>
              <NavLink to="/admin/accounting/ap-aging">
                <ClockDocIcon />
                AP Aging
              </NavLink>
              <NavLink to="/admin/accounting/reversals-report">
                <UndoIcon />
                Reversals Report
              </NavLink>
            </>
          )}
          {canSeePayroll && (
            <>
              <SectionLabel>Payroll</SectionLabel>
              {isSchoolAdmin && (
                <NavLink to="/admin/payroll/staff-salary">
                  <PayrollIcon />
                  Staff Salary
                </NavLink>
              )}
              <NavLink to="/admin/payroll/runs">
                <PlayCircleIcon />
                Payroll Runs
              </NavLink>
              {canPayPayroll && (
                <NavLink to="/admin/payroll/statutory-remittances">
                  <SendIcon />
                  Statutory Remittances
                </NavLink>
              )}
              <NavLink to="/admin/payroll/statutory-settings">
                <SetupIcon />
                Statutory Settings
              </NavLink>
              <NavLink to="/admin/payroll/analytics">
                <PeopleChartIcon />
                Analytics
              </NavLink>
            </>
          )}
          {canSeeAssetsBudgets && (
            <>
              <SectionLabel>Assets &amp; Budgets</SectionLabel>
              {hasModuleAccess('fixedAssets') && (
                <NavLink to="/admin/fixed-assets">
                  <FixedAssetsIcon />
                  Fixed Assets
                </NavLink>
              )}
              {hasModuleAccess('budgeting') && (
                <NavLink to="/admin/budgets">
                  <BudgetIcon />
                  Budgets
                </NavLink>
              )}
            </>
          )}
          {canSeeSetupItems && (
            <>
              <SectionLabel>Setup</SectionLabel>
              {hasModuleAccess('feesSetup', 'MANAGE') && (
                <NavLink to="/admin/fees">
                  <TagIcon />
                  Fee Item
                </NavLink>
              )}
              {isSchoolAdmin && (
                <NavLink to="/admin/expense-items">
                  <TagMinusIcon />
                  Expense Item
                </NavLink>
              )}
              {isSchoolAdmin && (
                <NavLink to="/admin/inventory-items">
                  <BoxIcon />
                  Inventory Item
                </NavLink>
              )}
              {hasModuleAccess('schoolSettings', 'MANAGE') && (
                <NavLink to="/admin/settings/sibling-discount">
                  <PercentIcon />
                  Sibling Discount
                </NavLink>
              )}
            </>
          )}
    </NavGroup>
  );
}

function MessagingNavGroup() {
  return (
    <NavGroup paths={MESSAGING_PATHS} icon={<span className="app-nav-icon"><MessagingIcon /></span>} label="Messaging">
      <NavLink to="/admin/messaging/compose" end>
        <PencilIcon />
        Compose Message
      </NavLink>
      <NavLink to="/admin/messaging/history">
        <HistoryIcon />
        Message History
      </NavLink>
    </NavGroup>
  );
}

// Merges the previous Assessment and Attendance menus, plus curriculum
// setup (Academic Years/Classes/Subjects/Grading) and Teacher Assignment
// (both previously SCHOOL_ADMIN-only items sitting elsewhere), into one
// "Academics" menu — sectioned so Setup/Assessment/Attendance still read as
// distinct areas. Each section keeps the role gate it had before the merge.
// Pre-school Activities setup lives under Assessment (not Setup) since
// class teachers, not just admins, can manage it.
function AcademicsNavGroup() {
  const { hasRole, hasModuleAccess } = useAuth();
  const isTeacher = hasRole('TEACHER');
  const canSeeAcademicSetup = hasModuleAccess('academicSetup', 'MANAGE');
  const canSeeSubjectsSetup = hasModuleAccess('subjects', 'MANAGE');
  const canSeeTeacherAssignments = hasModuleAccess('teacherAssignments', 'MANAGE');
  const canSeeTimetableSetup = hasModuleAccess('timetable', 'MANAGE');
  const canSeeSetupSection = canSeeAcademicSetup || canSeeSubjectsSetup || canSeeTeacherAssignments || canSeeTimetableSetup;
  // Weekly Grid only needs to actually use the timetable, not set it up.
  const canSeeTimetableGrid = hasModuleAccess('timetable');
  const canSeeActivities = hasModuleAccess('activities');
  const canSeeAssessment = hasModuleAccess('assessment');
  const canSeeReportCards = hasModuleAccess('reportCards');
  const canSeeAttendance = hasModuleAccess('attendance');
  // Analytics is whole-school, cross-class reporting — oversight-only, same
  // restriction as the backend's analyticsRoles guard. Register/Report and
  // Classwork/Project/Exam/Mark Sheet stay visible to a plain TEACHER (their
  // own class), Analytics does not — they get "My Analytics" instead,
  // scoped to just the classes they teach.
  const canSeeAssessmentAnalytics = hasModuleAccess('assessment', 'MANAGE');
  const canSeeAttendanceAnalytics = hasModuleAccess('attendance', 'MANAGE');

  return (
    <NavGroup paths={ACADEMICS_PATHS} icon={<span className="app-nav-icon"><AssessmentIcon /></span>} label="Academics">
      {canSeeSetupSection && (
            <>
              <SectionLabel>Setup</SectionLabel>
              {canSeeAcademicSetup && (
                <NavLink to="/admin/academic-years">
                  <CalendarIcon />
                  Academic Years
                </NavLink>
              )}
              {canSeeAcademicSetup && (
                <NavLink to="/admin/classes">
                  <ClassesIcon />
                  Classes
                </NavLink>
              )}
              {canSeeSubjectsSetup && (
                <NavLink to="/admin/subjects">
                  <SubjectsIcon />
                  Subjects
                </NavLink>
              )}
              {canSeeAcademicSetup && (
                <NavLink to="/admin/settings/grading">
                  <AssessmentIcon />
                  Grading
                </NavLink>
              )}
              {canSeeTeacherAssignments && (
                <NavLink to="/admin/teacher-assignments">
                  <AssignmentIcon />
                  Teacher Allocation
                </NavLink>
              )}
              {canSeeTimetableSetup && (
                <NavLink to="/admin/timetable-periods">
                  <TimetableIcon />
                  Timetable Periods
                </NavLink>
              )}
            </>
          )}
          {canSeeTimetableGrid && (
            <>
              <SectionLabel>Timetable</SectionLabel>
              <NavLink to="/admin/timetable">
                <GridIcon />
                Weekly Grid
              </NavLink>
            </>
          )}
          {(canSeeActivities || canSeeAssessment || canSeeReportCards) && <SectionLabel>Assessment</SectionLabel>}
          {canSeeActivities && (
            <NavLink to="/admin/setup/activities">
              <PuzzleIcon />
              Pre-school Activities
            </NavLink>
          )}
          {canSeeAssessment && (
            <>
              <NavLink to="/admin/assessment/classwork" end>
                <PencilIcon />
                Tests
              </NavLink>
              <NavLink to="/admin/assessment/projects">
                <LightbulbIcon />
                Project Scores
              </NavLink>
              <NavLink to="/admin/assessment/exam-scores">
                <ExamPaperIcon />
                Exam Scores
              </NavLink>
            </>
          )}
          {canSeeActivities && (
            <NavLink to="/admin/assessment/activity-ratings">
              <StarIcon />
              Activity Ratings
            </NavLink>
          )}
          {canSeeActivities && (
            <NavLink to="/admin/assessment/activity-daily-log">
              <DiaryIcon />
              Daily Activity Log
            </NavLink>
          )}
          {canSeeAssessment && (
            <>
              <NavLink to="/admin/assessment/reports/mark-sheet">
                <MarkSheetIcon />
                Mark Sheet
              </NavLink>
              <NavLink to="/admin/assessment/subject-trend">
                <TrendUpIcon />
                Subject Trend
              </NavLink>
            </>
          )}
          {isTeacher && (
            <NavLink to="/admin/assessment/my-analytics">
              <UserChartIcon />
              My Analytics
            </NavLink>
          )}
          {canSeeAssessmentAnalytics && (
            <NavLink to="/admin/assessment/analytics">
              <AnalyticsIcon />
              Analytics
            </NavLink>
          )}
          {canSeeReportCards && (
            <NavLink to="/admin/report-cards/generate">
              <CertificateIcon />
              Report Cards
            </NavLink>
          )}
          {canSeeAttendance && (
            <>
              <SectionLabel>Attendance</SectionLabel>
              <NavLink to="/admin/attendance/register">
                <AttendanceIcon />
                Register
              </NavLink>
              <NavLink to="/admin/attendance/report">
                <DocumentChartIcon />
                Report
              </NavLink>
            </>
          )}
          {canSeeAttendanceAnalytics && (
            <NavLink to="/admin/attendance/daily-overview">
              <EyeIcon />
              Daily Overview
            </NavLink>
          )}
          {isTeacher && (
            <NavLink to="/admin/attendance/my-analytics">
              <UserCheckIcon />
              My Analytics
            </NavLink>
          )}
          {canSeeAttendanceAnalytics && (
            <NavLink to="/admin/attendance/analytics">
              <CalendarChartIcon />
              Analytics
            </NavLink>
          )}
          {canSeeAttendanceAnalytics && (
            <NavLink to="/admin/attendance/settings">
              <ClockDocIcon />
              Attendance Settings
            </NavLink>
          )}
    </NavGroup>
  );
}

function IncidentsNavGroup() {
  return (
    <NavGroup paths={INCIDENT_PATHS} icon={<span className="app-nav-icon"><IssueIcon /></span>} label="Incidents">
      <NavLink to="/admin/incidents" end>
        <IssueIcon />
        Incidents
      </NavLink>
      <NavLink to="/admin/incidents/analytics">
        <AnalyticsIcon />
        Analytics
      </NavLink>
    </NavGroup>
  );
}

function HealthNavGroup() {
  return (
    <NavGroup paths={HEALTH_PATHS} icon={<span className="app-nav-icon"><HealthIcon /></span>} label="Health">
      <NavLink to="/admin/health" end>
        <HealthIcon />
        Health Records
      </NavLink>
      <NavLink to="/admin/health/analytics">
        <PieChartIcon />
        Analytics
      </NavLink>
    </NavGroup>
  );
}

function StaffNavGroup() {
  return (
    <NavGroup paths={STAFF_PATHS} icon={<span className="app-nav-icon"><StaffIcon /></span>} label="Staff">
      <NavLink to="/admin/staff" end>
        <StaffIcon />
        Staff
      </NavLink>
      <NavLink to="/admin/staff/separations">
        <PersonExitIcon />
        Separations
      </NavLink>
      <NavLink to="/admin/staff/list-report">
        <DirectoryIcon />
        Staff List Report
      </NavLink>
      <NavLink to="/admin/staff/attrition-report">
        <TrendDownIcon />
        Attrition Report
      </NavLink>
    </NavGroup>
  );
}

function TransportNavGroup() {
  const { hasModuleAccess } = useAuth();
  // Recording happens live, in the field, by whoever's riding the bus that
  // day — visible at the VIEW tier the group itself is gated at. Everything
  // else here is bulk vehicle/route/invoice management, MANAGE-only.
  const canManage = hasModuleAccess('transportManagement', 'MANAGE');

  return (
    <NavGroup paths={TRANSPORT_PATHS} icon={<span className="app-nav-icon"><TransportIcon /></span>} label="Transport">
      {canManage && (
        <>
          <NavLink to="/admin/transport/vehicles">
            <TransportIcon />
            Vehicles
          </NavLink>
          <NavLink to="/admin/transport/routes">
            <RouteIcon />
            Routes
          </NavLink>
          <NavLink to="/admin/transport/live">
            <LivePinIcon />
            Live Fleet
          </NavLink>
          <NavLink to="/admin/transport/subscriptions">
            <RepeatIcon />
            Subscriptions
          </NavLink>
          <NavLink to="/admin/transport/roster">
            <RosterIcon />
            Roster
          </NavLink>
          <NavLink to="/admin/transport/pickup-records">
            <InboxDownIcon />
            Pickup Records
          </NavLink>
          <NavLink to="/admin/transport/pickup-report">
            <ClipboardCheckIcon />
            Pickup Report
          </NavLink>
        </>
      )}
      <NavLink to="/admin/transport/dropoff-recording">
        <LocationArrowIcon />
        Drop-off Recording
      </NavLink>
      {canManage && (
        <>
          <NavLink to="/admin/transport/dropoff-report">
            <DocumentChartIcon />
            Drop-off Report
          </NavLink>
          <NavLink to="/admin/transport/dropoff-history">
            <HistoryIcon />
            Drop-off History
          </NavLink>
          <NavLink to="/admin/transport/dropoff-analytics">
            <PieChartIcon />
            Drop-off Analytics
          </NavLink>
        </>
      )}
      {canManage && (
        <>
          <NavLink to="/admin/transport/driver-activity">
            <ActivityPulseIcon />
            Driver Activity History
          </NavLink>
          <NavLink to="/admin/transport/billing">
            <ReceiptIcon />
            Billing
          </NavLink>
          <NavLink to="/admin/transport/payments">
            <CardIcon />
            Payments
          </NavLink>
          <NavLink to="/admin/transport/debtors">
            <PersonAlertIcon />
            Debtors
          </NavLink>
          <NavLink to="/admin/transport/statement">
            <LedgerIcon />
            Statement
          </NavLink>
        </>
      )}
    </NavGroup>
  );
}

// Own top-level group, not nested under Attendance or Transport — a gate
// event applies to every student regardless of bus usage, so it isn't a
// sub-concern of either. "Check-in"/"Daily Report" are visible at the VIEW
// tier the group itself is gated at (HEAD_TEACHER's default); only the
// dismissal-time setting needs MANAGE.
function GateLogNavGroup() {
  const { hasModuleAccess } = useAuth();
  const canManage = hasModuleAccess('gateLog', 'MANAGE');

  return (
    <NavGroup paths={GATE_LOG_PATHS} icon={<span className="app-nav-icon"><GateIcon /></span>} label="Gate Log">
      <NavLink to="/admin/gate-log/today">
        <GateIcon />
        Check-in
      </NavLink>
      <NavLink to="/admin/gate-log/daily-report">
        <DocumentChartIcon />
        Daily Report
      </NavLink>
      {canManage && (
        <NavLink to="/admin/gate-log/settings">
          <ClockDocIcon />
          Settings
        </NavLink>
      )}
    </NavGroup>
  );
}

export function AppLayout() {
  const {
    user, isPlatform, hasRole, hasModuleAccess, logout,
  } = useAuth();
  const location = useLocation();
  // Off-canvas on phones/small tablets — with this many nav groups, the
  // generic .app-shell collapse (a horizontally-scrolling strip) has
  // nowhere near enough room to work with. Closed by default; the mobile
  // top bar's hamburger opens it, a backdrop click / Escape / following a
  // link all close it again.
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  // Desktop icons-only collapse — persisted so it survives a refresh/new
  // tab. Irrelevant on mobile, where the sidebar is already an off-canvas
  // drawer closed by default (see .app-sidebar-collapse-toggle's
  // min-width media query, which hides the toggle below 769px).
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('vx-sidebar-collapsed') === '1');
  useEffect(() => {
    localStorage.setItem('vx-sidebar-collapsed', collapsed ? '1' : '0');
  }, [collapsed]);
  // Hover "notification" of a collapsed nav item's name — a single
  // position:fixed element (see .app-sidebar-tooltip) rather than a
  // CSS-only per-item flyout, since .app-nav's own overflow-y: auto
  // clips absolutely-positioned children trying to escape sideways.
  // Delegated (one listener on the nav/footer, not one per item) so
  // adding a nav item later doesn't need its own hover wiring.
  const [sidebarTooltip, setSidebarTooltip] = useState(null);
  const handleSidebarItemHover = (e) => {
    if (!collapsed) return;
    const item = e.target.closest('a, button');
    if (!item) return;
    const label =
      item.querySelector('.app-nav-label')?.textContent ||
      item.getAttribute('aria-label') ||
      item.getAttribute('title');
    if (!label) return;
    const rect = item.getBoundingClientRect();
    setSidebarTooltip({ label, top: rect.top + rect.height / 2 });
  };
  const handleSidebarItemLeave = (e) => {
    if (e.relatedTarget && e.currentTarget.contains(e.relatedTarget)) return;
    setSidebarTooltip(null);
  };
  const brandName = isPlatform ? 'VX School' : user?.schoolName || 'Your School';
  const brandLogo = !isPlatform && user?.schoolLogoUrl || null;
  // The school's own branding color (School Settings > Branding), reused
  // here as the sidebar's single accent instead of the fixed gold default —
  // same --rc-primary pattern ReportCardDocument/BillDocument/ID cards use,
  // just as a CSS custom property on the sidebar rather than a print
  // document. Guarded against colors too dark to read as small icon/text
  // accents on the sidebar's own dark-green surface: getOnColor(hex) returns
  // white when hex itself is dark (white reads best on it), so that case
  // falls back to the default gold instead of a near-invisible accent.
  const schoolBrandColor = !isPlatform && isValidHexColor(user?.schoolBrandColor) ? user.schoolBrandColor : null;
  const sidebarAccent = schoolBrandColor && getOnColor(schoolBrandColor) !== '#ffffff' ? schoolBrandColor : null;
  const sidebarStyle = sidebarAccent ? { '--sidebar-active-accent': sidebarAccent } : undefined;
  const isSchoolAdmin = hasRole('SCHOOL_ADMIN');
  // Derived from the same role flags the nav already gates on — not a new
  // concept, just a label for the footer identity card.
  const footerRoleLabel = isPlatform ? 'Platform Admin' : isSchoolAdmin ? 'Administrator' : 'Staff';
  // Whether each nav group has anything at all to show this user — each
  // group itself re-derives its own finer per-section/per-link visibility
  // (see StudentNavGroup/FinancialsNavGroup/AcademicsNavGroup/etc. above),
  // this is just "is it worth rendering the group's toggle button".
  const canSeeStudents = hasModuleAccess('students');
  const canSeeStaff = hasModuleAccess('staff', 'MANAGE');
  const canSeeDuties = hasModuleAccess('duties', 'MANAGE');
  const canSeeTransport = hasModuleAccess('transportManagement');
  const canSeeGateLog = hasModuleAccess('gateLog');
  const canSeeFinancials = ['billing', 'levies', 'expenses', 'pettyCash', 'inventory', 'accounting', 'fixedAssets', 'budgeting', 'payroll']
    .some((moduleKey) => hasModuleAccess(moduleKey));
  const canSeeSetup = isSchoolAdmin
    || ['duties', 'schoolSettings', 'dataImport'].some((moduleKey) => hasModuleAccess(moduleKey, 'MANAGE'));
  const canSeeMessaging = hasModuleAccess('communications', 'MANAGE');
  const canSeeAcademics = ['academicSetup', 'subjects', 'teacherAssignments', 'timetable', 'activities', 'assessment', 'reportCards', 'attendance']
    .some((moduleKey) => hasModuleAccess(moduleKey));
  const canSeeBirthdays = hasModuleAccess('students');
  const canSeeIncidents = hasModuleAccess('incidents', 'CONTRIBUTE');
  const canSeeHealth = hasModuleAccess('health');

  // Current year/term shown in the topbar — same isCurrent derivation
  // ParentHomePage's hero already uses, so both surfaces agree on what
  // "current" means.
  const { currentYear: currentAcademicYear, currentTerm } = useCurrentAcademicPeriod({ enabled: !isPlatform });

  const { data: openIssueCount = 0 } = useQuery({
    queryKey: ['issues-open-count'],
    queryFn: fetchOpenIssueCount,
    enabled: canSeeMessaging,
    refetchInterval: 60000,
  });

  // Every school role sees their own notifications (unlike the sections
  // above, this isn't gated by role — it's self-scoped server-side by JWT).
  const { data: notifications = [] } = useQuery({
    queryKey: ['notifications'],
    queryFn: fetchNotifications,
    enabled: !isPlatform,
    refetchInterval: 60000,
  });
  const unreadNotificationCount = notifications.filter((n) => !n.isRead).length;

  useEffect(() => {
    if (!mobileNavOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setMobileNavOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mobileNavOpen]);

  return (
    <div className="app-shell">
      <header className="app-mobile-topbar">
        <button
          type="button"
          className="app-mobile-topbar-toggle"
          onClick={() => setMobileNavOpen((v) => !v)}
          aria-label={mobileNavOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={mobileNavOpen}
        >
          {mobileNavOpen ? <CloseIcon /> : <MenuIcon />}
        </button>
        <div className="app-brand">
          <span className="app-brand-mark">
            {brandLogo ? <img src={brandLogo} alt="" /> : <SchoolMarkIcon />}
          </span>
          <span className="app-brand-name">{brandName}</span>
        </div>
      </header>

      {mobileNavOpen && (
        <div
          className="app-nav-overlay open"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`app-sidebar${mobileNavOpen ? ' app-sidebar-open' : ''}${collapsed ? ' collapsed' : ''}`}
        style={sidebarStyle}
      >
        <div className="app-brand">
          <span className="app-brand-mark" title={brandName}>
            {brandLogo ? <img src={brandLogo} alt={brandName} /> : <SchoolMarkIcon />}
          </span>
          <button
            type="button"
            className="app-sidebar-collapse-toggle"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <SidebarCollapseIcon collapsed={collapsed} />
          </button>
        </div>

        {!isPlatform && !collapsed && (currentTerm || currentAcademicYear) && (
          <div className="app-sidebar-period" title={[currentTerm?.name, currentAcademicYear?.name].filter(Boolean).join(' · ')}>
            <CalendarIcon />
            <span>
              {[currentTerm?.name, currentAcademicYear?.name].filter(Boolean).join(' · ')}
            </span>
          </div>
        )}

        <SidebarCollapseContext.Provider value={{ collapsed, setCollapsed }}>
          <nav
            className="app-nav"
            onClick={(e) => { if (e.target.closest('a')) setMobileNavOpen(false); }}
            onMouseOver={handleSidebarItemHover}
            onMouseOut={handleSidebarItemLeave}
          >
            {isPlatform ? (
              <>
                <NavLink to="/platform/schools" title={collapsed ? 'Schools' : undefined}>
                  <span className="app-nav-icon"><BuildingsIcon /></span>
                  <span className="app-nav-label">Schools</span>
                </NavLink>
                <NavLink to="/platform/analytics" title={collapsed ? 'Analytics' : undefined}>
                  <span className="app-nav-icon"><AnalyticsIcon /></span>
                  <span className="app-nav-label">Analytics</span>
                </NavLink>
                <NavLink to="/platform/statutory-settings" title={collapsed ? 'Statutory Settings' : undefined}>
                  <span className="app-nav-icon"><SetupIcon /></span>
                  <span className="app-nav-label">Statutory Settings</span>
                </NavLink>
              </>
            ) : (
              <>
                <NavLink to="/admin/dashboard" end title={collapsed ? 'Dashboard' : undefined}>
                  <span className="app-nav-icon"><DashboardIcon /></span>
                  <span className="app-nav-label">Dashboard</span>
                </NavLink>
                <NavLink to="/admin/my-payslips" title={collapsed ? 'My Payslips' : undefined}>
                  <span className="app-nav-icon"><PayrollIcon /></span>
                  <span className="app-nav-label">My Payslips</span>
                </NavLink>
                <NavLink to="/admin/my-leave-requests" title={collapsed ? 'My Leave Requests' : undefined}>
                  <span className="app-nav-icon"><CalendarIcon /></span>
                  <span className="app-nav-label">My Leave Requests</span>
                </NavLink>
                <NavLink to="/admin/notifications" title={collapsed ? 'Notifications' : undefined}>
                  <span className="app-nav-icon"><NotificationIcon /></span>
                  <span className="app-nav-label">Notifications</span>
                  {unreadNotificationCount > 0 && <span className="nav-badge">{unreadNotificationCount}</span>}
                </NavLink>
                {canSeeStudents && <StudentNavGroup />}
                {canSeeStaff && <StaffNavGroup />}
                {canSeeDuties && (
                  <NavLink to="/admin/duty-roster" title={collapsed ? 'Staff Duty Roster' : undefined}>
                    <span className="app-nav-icon"><RosterIcon /></span>
                    <span className="app-nav-label">Staff Duty Roster</span>
                  </NavLink>
                )}
                {canSeeTransport && <TransportNavGroup />}
                {canSeeGateLog && <GateLogNavGroup />}
                {isSchoolAdmin && (
                  <NavLink to="/admin/users" title={collapsed ? 'Users' : undefined}>
                    <span className="app-nav-icon"><UsersIcon /></span>
                    <span className="app-nav-label">Users</span>
                  </NavLink>
                )}
                {canSeeAcademics && <AcademicsNavGroup />}
                {canSeeFinancials && <FinancialsNavGroup />}
                {canSeeSetup && <SetupNavGroup />}
                {canSeeMessaging && (
                  <NavLink to="/admin/announcements" title={collapsed ? 'Announcements' : undefined}>
                    <span className="app-nav-icon"><AnnouncementIcon /></span>
                    <span className="app-nav-label">Announcements</span>
                  </NavLink>
                )}
                {canSeeMessaging && (
                  <NavLink to="/admin/newsletters" title={collapsed ? 'Newsletters' : undefined}>
                    <span className="app-nav-icon"><NewsletterIcon /></span>
                    <span className="app-nav-label">Newsletters</span>
                  </NavLink>
                )}
                {canSeeMessaging && (
                  <NavLink to="/admin/issues" title={collapsed ? 'Issues' : undefined}>
                    <span className="app-nav-icon"><IssueIcon /></span>
                    <span className="app-nav-label">Issues</span>
                    {openIssueCount > 0 && <span className="nav-badge">{openIssueCount}</span>}
                  </NavLink>
                )}
                {canSeeMessaging && <MessagingNavGroup />}
                {canSeeBirthdays && (
                  <NavLink to="/admin/students/birthdays" title={collapsed ? 'Birthdays' : undefined}>
                    <span className="app-nav-icon"><BirthdayIcon /></span>
                    <span className="app-nav-label">Birthdays</span>
                  </NavLink>
                )}
                {canSeeIncidents && <IncidentsNavGroup />}
                {canSeeHealth && <HealthNavGroup />}
              </>
            )}
          </nav>
        </SidebarCollapseContext.Provider>

        <div
          className="app-sidebar-footer"
          onMouseOver={handleSidebarItemHover}
          onMouseOut={handleSidebarItemLeave}
        >
          <div className="app-sidebar-identity" title={collapsed ? (user?.fullName || user?.email) : undefined}>
            <span className="app-sidebar-avatar">{getInitials(user?.fullName, user?.email)}</span>
            <span className="app-sidebar-identity-text">
              <span className="app-user-email">{user?.fullName || user?.email}</span>
              <span className="app-sidebar-role">{footerRoleLabel}</span>
            </span>
          </div>
          <div className="app-sidebar-footer-row">
            <ThemeToggle />
            <button type="button" onClick={logout} title={collapsed ? 'Log out' : undefined}>
              <LogoutIcon />
              <span className="app-nav-label">Log out</span>
            </button>
          </div>
        </div>

        {collapsed && sidebarTooltip && (
          <div className="app-sidebar-tooltip" style={{ top: sidebarTooltip.top }}>
            {sidebarTooltip.label}
          </div>
        )}
      </aside>

      <div className="app-content-column">
        <header className="app-topbar">
          {!isPlatform && (currentTerm || currentAcademicYear) && (
            <span className="app-topbar-period">
              <CalendarIcon />
              {currentTerm && (
                <span className="app-topbar-period-item">
                  <span className="app-topbar-period-label">Term</span>
                  {currentTerm.name}
                </span>
              )}
              {currentAcademicYear && (
                <span className="app-topbar-period-item">
                  <span className="app-topbar-period-label">Academic Year</span>
                  {currentAcademicYear.name}
                </span>
              )}
            </span>
          )}
          {!isPlatform && (
            <Link
              to="/admin/notifications"
              className="app-topbar-icon-btn"
              aria-label={`Notifications${unreadNotificationCount > 0 ? ` (${unreadNotificationCount} unread)` : ''}`}
            >
              <NotificationIcon />
              {unreadNotificationCount > 0 && (
                <span className="nav-badge app-topbar-badge">{unreadNotificationCount}</span>
              )}
            </Link>
          )}
          <div className="app-topbar-user">
            <span className="app-topbar-avatar">{getInitials(user?.fullName, user?.email)}</span>
            <span className="app-topbar-user-name">{user?.fullName || user?.email}</span>
          </div>
        </header>

        <CurrentPeriodBanner />

        <main className="app-main">
          <PageTransition routeKey={location.pathname}>
            <Outlet />
          </PageTransition>
        </main>
      </div>
    </div>
  );
}
