import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../store/AuthContext';
import { useTenantAccent } from '../store/useTenantAccent';
import { SchoolMarkIcon } from '../features/auth/icons';
import { fetchOpenIssueCount } from '../features/issues/api';
import { fetchNotifications } from '../features/notifications/api';
import { ThemeToggle } from './ThemeToggle';

// System/access setup only — academic setup (years/classes/subjects/
// activities/grading) moved into ACADEMICS_PATHS below, and fee/discount
// setup moved into FINANCIALS_PATHS, so this residual group still reads as
// one coherent thing ("system configuration") rather than a catch-all.
const SETUP_PATHS = [
  '/admin/staff-duty',
  '/admin/user-access',
  '/admin/messaging-settings',
  '/admin/billing/history',
  '/admin/data-import',
];

const STUDENT_PATHS = [
  '/admin/students/admission',
  '/admin/students/enrollment',
  '/admin/students/directory',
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

function NotificationIcon() {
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

function DashboardIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="3.5" width="7.5" height="7.5" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
      <rect x="13" y="3.5" width="7.5" height="4.5" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
      <rect x="13" y="11.5" width="7.5" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
      <rect x="3.5" y="14" width="7.5" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="5" width="17" height="16" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function ClassesIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="4.5" width="17" height="13" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M8 20.5h8M12 17.5v3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function SubjectsIcon() {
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

function StaffIcon() {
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

function ImportIcon() {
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

function DutyIcon() {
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

function RosterIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="4.5" width="17" height="16" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3.5 9.5h17" stroke="currentColor" strokeWidth="1.6" />
      <path d="M7.5 3v3M16.5 3v3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M7.5 13.5h3M7.5 16.5h6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function AssignmentIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="5" y="4" width="14" height="17" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M9 3.5h6a1 1 0 0 1 1 1V6H8V4.5a1 1 0 0 1 1-1Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M8.5 12.5l2 2 4-4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function BuildingsIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="9" width="7" height="12" rx="1" stroke="currentColor" strokeWidth="1.6" />
      <rect x="14" y="3" width="7" height="18" rx="1" stroke="currentColor" strokeWidth="1.6" />
      <path d="M6 13h1M6 17h1M17 7h1M17 11h1M17 15h1" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function UsersIcon() {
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

function ShieldIcon() {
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

function StudentIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 4 3 8.5 12 13l9-4.5L12 4Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M7 11v4.5c0 1.7 2.2 3 5 3s5-1.3 5-3V11" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M20 9.5v5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function AdmissionFlowIcon() {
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

function EnrollmentIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="9.5" cy="7.5" r="3.2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3.5 19.5c0-3.2 2.7-5.5 6-5.5s6 2.3 6 5.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M18 8v6M15 11h6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function DirectoryIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="4" y="3.5" width="16" height="17" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M8 8.5h8M8 12h8M8 15.5h5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function PromotionIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 16.5 10 10l4 4 6-7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M14.5 6.5H20v5.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function GraduationIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M2 9.5 12 5l10 4.5-10 4.5-10-4.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6 11.5v4c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5v-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M20 10v5.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function TransferIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 8h13M13 4l4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M20 16H7M11 12l-4 4 4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SetupIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M19.4 13.5a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V19.5a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1.08-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H4.5a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1.08 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H10a1.65 1.65 0 0 0 1-1.51V4.5a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V10a1.65 1.65 0 0 0 1.51 1h.09a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ReceiptIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M9 8h6M9 12h6M9 16h3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function AnalyticsIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 20V10M12 20V4M20 20v-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function FeesIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M12 7v10M14.8 9.5c0-1.1-1.2-2-2.8-2s-2.8.9-2.8 2 1.2 1.7 2.8 2 2.8.9 2.8 2-1.2 2-2.8 2-2.8-.9-2.8-2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function FinancialsIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="6" width="17" height="13" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3.5 10h17" stroke="currentColor" strokeWidth="1.6" />
      <path d="M7 14h4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function LeviesIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 5.5h13l3 3-9.5 9.5-6.5-6.5V5.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="9" cy="10" r="1.4" fill="currentColor" />
    </svg>
  );
}

function ExpensesIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="4.5" width="17" height="15" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M7.5 9h9M7.5 12.5h9M7.5 16h5.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function InventoryIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M3.5 8.5 12 4l8.5 4.5v7L12 20l-8.5-4.5v-7Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M3.5 8.5 12 13l8.5-4.5M12 13v7" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

function AccountingIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3v18M7 7.5c0-1.5 1.8-2.5 4-2.5s4 1 4 2.5-1.8 2.5-4 2.5-4 1-4 2.5 1.8 2.5 4 2.5 4-1 4-2.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function PayrollIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="5.5" width="17" height="13" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="2.5" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function FixedAssetsIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 10l8-5.5 8 5.5v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-9Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M9 20v-6h6v6" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

function BudgetIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3v3M12 18v3M4.5 12h3M16.5 12h3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="12" cy="12" r="5.5" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function MessagingIcon() {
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

function AnnouncementIcon() {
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

function NewsletterIcon() {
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

function BirthdayIcon() {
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

function HealthIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 21s-7.5-4.6-10-9.3C.5 8.4 2.3 5 5.6 5c1.9 0 3.4 1 4.4 2.5C11 6 12.5 5 14.4 5c3.3 0 5.1 3.4 3.6 6.7C19.5 16.4 12 21 12 21Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M9 11h2.2l1-2 1.6 3.6 1-1.6H16" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IssueIcon() {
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

function AttendanceIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="4.5" width="17" height="16" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3.5 9.5h17" stroke="currentColor" strokeWidth="1.6" />
      <path d="M7.5 3v3M16.5 3v3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M8 14.5l2 2 5-5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function AssessmentIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 19V5a1 1 0 0 1 1-1h11l4 4v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M8 12h8M8 16h5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M16 4v3a1 1 0 0 0 1 1h3" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

function TransportIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 16V7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4 16h16v1.5a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1V17M6 18.5a1 1 0 0 1-1-1V16M4 11h16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="8" cy="18.5" r="1.4" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="16" cy="18.5" r="1.4" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function TimetableIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="4.5" width="17" height="16" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3.5 9.5h17M9 4.5v16" stroke="currentColor" strokeWidth="1.6" />
      <path d="M7.5 3v3M16.5 3v3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function MenuIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 6.5h16M4 12h16M4 17.5h16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function ChevronIcon({ open }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`app-nav-group-chevron${open ? ' open' : ''}`}
    >
      <path d="M9 6l6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// A non-interactive caption inside an open nav group's item list — used to
// break a large merged menu (Academics, Financials) into recognizable
// sub-sections without introducing a second level of expand/collapse.
function SectionLabel({ children }) {
  return <div className="app-nav-section-label">{children}</div>;
}

function LogoutIcon() {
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

function StudentNavGroup() {
  const location = useLocation();
  const isChildActive = STUDENT_PATHS.some((path) => location.pathname.startsWith(path));
  const [manualOpen, setManualOpen] = useState(null);
  const open = manualOpen === null ? isChildActive : manualOpen;

  return (
    <div className="app-nav-group">
      <button
        type="button"
        className={`app-nav-group-toggle${isChildActive ? ' active' : ''}`}
        onClick={() => setManualOpen(!open)}
        aria-expanded={open}
      >
        <StudentIcon />
        Student
        <ChevronIcon open={open} />
      </button>
      {open && (
        <div className="app-nav-group-items">
          <NavLink to="/admin/students/admission">
            <AdmissionFlowIcon />
            Admission
          </NavLink>
          <NavLink to="/admin/students/enrollment">
            <EnrollmentIcon />
            Enrollment
          </NavLink>
          <NavLink to="/admin/students/directory">
            <DirectoryIcon />
            Directory
          </NavLink>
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
        </div>
      )}
    </div>
  );
}

function SetupNavGroup() {
  const location = useLocation();
  const isChildActive = SETUP_PATHS.some((path) => location.pathname.startsWith(path));
  const [manualOpen, setManualOpen] = useState(null);
  const open = manualOpen === null ? isChildActive : manualOpen;

  return (
    <div className="app-nav-group">
      <button
        type="button"
        className={`app-nav-group-toggle${isChildActive ? ' active' : ''}`}
        onClick={() => setManualOpen(!open)}
        aria-expanded={open}
      >
        <SetupIcon />
        Setup
        <ChevronIcon open={open} />
      </button>
      {open && (
        <div className="app-nav-group-items">
          <NavLink to="/admin/staff-duty">
            <DutyIcon />
            Staff Duty
          </NavLink>
          <NavLink to="/admin/user-access">
            <ShieldIcon />
            User Access
          </NavLink>
          <NavLink to="/admin/messaging-settings">
            <MessagingIcon />
            Messaging Settings
          </NavLink>
          <NavLink to="/admin/billing/history">
            <ReceiptIcon />
            Payment History
          </NavLink>
          <NavLink to="/admin/data-import">
            <ImportIcon />
            Bulk Data Import
          </NavLink>
        </div>
      )}
    </div>
  );
}

// Merges the previous Financials/Levies/Expenses/Accounting/Payroll menus
// plus the standalone Fixed Assets/Budgets links and the fee/discount setup
// items into one "Financials" menu, sectioned internally so it still reads
// as distinct areas rather than one long list. Each section keeps exactly
// the role gate it had before the merge, so visibility per role is
// unchanged — only the outer container is now shared.
function FinancialsNavGroup() {
  const location = useLocation();
  const { hasRole } = useAuth();
  const isSchoolAdmin = hasRole('SCHOOL_ADMIN');
  const canSeeFinancials = isSchoolAdmin || hasRole('ACCOUNTANT', 'HEAD_TEACHER');
  const canSeeLevies = isSchoolAdmin || hasRole('ACCOUNTANT', 'HEAD_TEACHER');
  const canSeeExpenses = isSchoolAdmin || hasRole('ACCOUNTANT', 'ADMINISTRATOR', 'HEAD_TEACHER');
  const canSeeInventory = isSchoolAdmin || hasRole('ACCOUNTANT', 'ADMINISTRATOR', 'HEAD_TEACHER');
  const canSeePayroll = isSchoolAdmin || hasRole('ACCOUNTANT', 'HEAD_TEACHER');
  const canPayPayroll = isSchoolAdmin || hasRole('ACCOUNTANT');
  const isChildActive = FINANCIALS_PATHS.some((path) => location.pathname.startsWith(path));
  const [manualOpen, setManualOpen] = useState(null);
  const open = manualOpen === null ? isChildActive : manualOpen;

  return (
    <div className="app-nav-group">
      <button
        type="button"
        className={`app-nav-group-toggle${isChildActive ? ' active' : ''}`}
        onClick={() => setManualOpen(!open)}
        aria-expanded={open}
      >
        <FinancialsIcon />
        Financials
        <ChevronIcon open={open} />
      </button>
      {open && (
        <div className="app-nav-group-items">
          {canSeeFinancials && (
            <>
              <SectionLabel>Billing</SectionLabel>
              <NavLink to="/admin/financials/billing" end>
                <FeesIcon />
                Billing
              </NavLink>
              <NavLink to="/admin/financials/bills">
                <FeesIcon />
                View bills
              </NavLink>
              <NavLink to="/admin/financials/bill-analytics">
                <FeesIcon />
                Bill analytics
              </NavLink>
              <NavLink to="/admin/financials/fee-payments">
                <FeesIcon />
                Fee Payments
              </NavLink>
              <NavLink to="/admin/financials/payment-analytics">
                <FeesIcon />
                Payment Analytics
              </NavLink>
              <NavLink to="/admin/financials/reports/bills">
                <FeesIcon />
                Bills Report
              </NavLink>
              <NavLink to="/admin/financials/reports/payments">
                <FeesIcon />
                Payments Report
              </NavLink>
              <NavLink to="/admin/financials/reports/student-statement">
                <FeesIcon />
                Student Statement
              </NavLink>
              <NavLink to="/admin/financials/reports/debtors">
                <FeesIcon />
                Debtors Report
              </NavLink>
              <NavLink to="/admin/financials/reports/admission-payments">
                <FeesIcon />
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
                <LeviesIcon />
                Collect Payments
              </NavLink>
              <NavLink to="/admin/levies/reports/payments">
                <LeviesIcon />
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
                <ExpensesIcon />
                Analytics
              </NavLink>
              <NavLink to="/admin/expenses/report">
                <ExpensesIcon />
                Report
              </NavLink>
              <NavLink to="/admin/accounting/petty-cash">
                <ExpensesIcon />
                Petty Cash
              </NavLink>
              <NavLink to="/admin/accounting/petty-cash/report">
                <ExpensesIcon />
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
                <InventoryIcon />
                Analytics
              </NavLink>
              <NavLink to="/admin/inventory/report">
                <InventoryIcon />
                Report
              </NavLink>
            </>
          )}
          {canSeeFinancials && (
            <>
              <SectionLabel>Accounting</SectionLabel>
              <NavLink to="/admin/accounting/chart-of-accounts">
                <AccountingIcon />
                Chart of Accounts
              </NavLink>
              <NavLink to="/admin/accounting/cash-accounts">
                <AccountingIcon />
                Cash &amp; Bank Accounts
              </NavLink>
              <NavLink to="/admin/accounting/bank-transactions">
                <AccountingIcon />
                Bank Deposits &amp; Withdrawals
              </NavLink>
              <NavLink to="/admin/accounting/bank-reconciliation">
                <AccountingIcon />
                Bank Reconciliation
              </NavLink>
              <NavLink to="/admin/accounting/journal-entries">
                <AccountingIcon />
                Journal Entries
              </NavLink>
              <NavLink to="/admin/accounting/statements">
                <AccountingIcon />
                Financial Statements
              </NavLink>
              <NavLink to="/admin/accounting/ap-aging">
                <AccountingIcon />
                AP Aging
              </NavLink>
              <NavLink to="/admin/accounting/reversals-report">
                <AccountingIcon />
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
                <PayrollIcon />
                Payroll Runs
              </NavLink>
              {canPayPayroll && (
                <NavLink to="/admin/payroll/statutory-remittances">
                  <PayrollIcon />
                  Statutory Remittances
                </NavLink>
              )}
              <NavLink to="/admin/payroll/statutory-settings">
                <PayrollIcon />
                Statutory Settings
              </NavLink>
              <NavLink to="/admin/payroll/analytics">
                <PayrollIcon />
                Analytics
              </NavLink>
            </>
          )}
          {canSeeFinancials && (
            <>
              <SectionLabel>Assets &amp; Budgets</SectionLabel>
              <NavLink to="/admin/fixed-assets">
                <FixedAssetsIcon />
                Fixed Assets
              </NavLink>
              <NavLink to="/admin/budgets">
                <BudgetIcon />
                Budgets
              </NavLink>
            </>
          )}
          {isSchoolAdmin && (
            <>
              <SectionLabel>Setup</SectionLabel>
              <NavLink to="/admin/fees">
                <FeesIcon />
                Fee Item
              </NavLink>
              <NavLink to="/admin/expense-items">
                <ExpensesIcon />
                Expense Item
              </NavLink>
              <NavLink to="/admin/inventory-items">
                <InventoryIcon />
                Inventory Item
              </NavLink>
              <NavLink to="/admin/settings/sibling-discount">
                <FeesIcon />
                Sibling Discount
              </NavLink>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function MessagingNavGroup() {
  const location = useLocation();
  const isChildActive = MESSAGING_PATHS.some((path) => location.pathname.startsWith(path));
  const [manualOpen, setManualOpen] = useState(null);
  const open = manualOpen === null ? isChildActive : manualOpen;

  return (
    <div className="app-nav-group">
      <button
        type="button"
        className={`app-nav-group-toggle${isChildActive ? ' active' : ''}`}
        onClick={() => setManualOpen(!open)}
        aria-expanded={open}
      >
        <MessagingIcon />
        Messaging
        <ChevronIcon open={open} />
      </button>
      {open && (
        <div className="app-nav-group-items">
          <NavLink to="/admin/messaging/compose" end>
            <MessagingIcon />
            Compose Message
          </NavLink>
          <NavLink to="/admin/messaging/history">
            <MessagingIcon />
            Message History
          </NavLink>
        </div>
      )}
    </div>
  );
}

// Merges the previous Assessment and Attendance menus, plus curriculum
// setup (Academic Years/Classes/Subjects/Pre-school Activities/Grading) and
// Teacher Assignment (both previously SCHOOL_ADMIN-only items sitting
// elsewhere), into one "Academics" menu — sectioned so Setup/Assessment/
// Attendance still read as distinct areas. Each section keeps the role gate
// it had before the merge.
function AcademicsNavGroup() {
  const location = useLocation();
  const { hasRole } = useAuth();
  const isSchoolAdmin = hasRole('SCHOOL_ADMIN');
  // Analytics is whole-school, cross-class reporting — oversight-only, same
  // restriction as the backend's analyticsRoles guard. Register/Report and
  // Classwork/Project/Exam/Mark Sheet stay visible to a plain TEACHER (their
  // own class), Analytics does not — they get "My Analytics" instead,
  // scoped to just the classes they teach.
  const canSeeAnalytics = hasRole('SCHOOL_ADMIN', 'HEAD_TEACHER');
  const isTeacher = hasRole('TEACHER');
  const isChildActive = ACADEMICS_PATHS.some((path) => location.pathname.startsWith(path));
  const [manualOpen, setManualOpen] = useState(null);
  const open = manualOpen === null ? isChildActive : manualOpen;

  return (
    <div className="app-nav-group">
      <button
        type="button"
        className={`app-nav-group-toggle${isChildActive ? ' active' : ''}`}
        onClick={() => setManualOpen(!open)}
        aria-expanded={open}
      >
        <AssessmentIcon />
        Academics
        <ChevronIcon open={open} />
      </button>
      {open && (
        <div className="app-nav-group-items">
          {isSchoolAdmin && (
            <>
              <SectionLabel>Setup</SectionLabel>
              <NavLink to="/admin/academic-years">
                <CalendarIcon />
                Academic Years
              </NavLink>
              <NavLink to="/admin/classes">
                <ClassesIcon />
                Classes
              </NavLink>
              <NavLink to="/admin/subjects">
                <SubjectsIcon />
                Subjects
              </NavLink>
              <NavLink to="/admin/setup/activities">
                <SubjectsIcon />
                Pre-school Activities
              </NavLink>
              <NavLink to="/admin/settings/grading">
                <AssessmentIcon />
                Grading
              </NavLink>
              <NavLink to="/admin/teacher-assignments">
                <AssignmentIcon />
                Teacher Allocation
              </NavLink>
              <NavLink to="/admin/timetable-periods">
                <TimetableIcon />
                Timetable Periods
              </NavLink>
            </>
          )}
          {canSeeAnalytics && (
            <>
              <SectionLabel>Timetable</SectionLabel>
              <NavLink to="/admin/timetable">
                <TimetableIcon />
                Weekly Grid
              </NavLink>
            </>
          )}
          <SectionLabel>Assessment</SectionLabel>
          <NavLink to="/admin/assessment/classwork" end>
            <AssessmentIcon />
            Classwork Scores
          </NavLink>
          <NavLink to="/admin/assessment/projects">
            <AssessmentIcon />
            Project Scores
          </NavLink>
          <NavLink to="/admin/assessment/exam-scores">
            <AssessmentIcon />
            Exam Scores
          </NavLink>
          <NavLink to="/admin/assessment/activity-ratings">
            <AssessmentIcon />
            Activity Ratings
          </NavLink>
          <NavLink to="/admin/assessment/reports/mark-sheet">
            <AssessmentIcon />
            Mark Sheet
          </NavLink>
          <NavLink to="/admin/assessment/subject-trend">
            <AssessmentIcon />
            Subject Trend
          </NavLink>
          {isTeacher && (
            <NavLink to="/admin/assessment/my-analytics">
              <AssessmentIcon />
              My Analytics
            </NavLink>
          )}
          {canSeeAnalytics && (
            <NavLink to="/admin/assessment/analytics">
              <AssessmentIcon />
              Analytics
            </NavLink>
          )}
          <NavLink to="/admin/report-cards/generate">
            <AssessmentIcon />
            Report Cards
          </NavLink>
          <SectionLabel>Attendance</SectionLabel>
          <NavLink to="/admin/attendance/register">
            <AttendanceIcon />
            Register
          </NavLink>
          <NavLink to="/admin/attendance/report">
            <AttendanceIcon />
            Report
          </NavLink>
          {canSeeAnalytics && (
            <NavLink to="/admin/attendance/daily-overview">
              <AttendanceIcon />
              Daily Overview
            </NavLink>
          )}
          {isTeacher && (
            <NavLink to="/admin/attendance/my-analytics">
              <AttendanceIcon />
              My Analytics
            </NavLink>
          )}
          {canSeeAnalytics && (
            <NavLink to="/admin/attendance/analytics">
              <AttendanceIcon />
              Analytics
            </NavLink>
          )}
        </div>
      )}
    </div>
  );
}

function IncidentsNavGroup() {
  const location = useLocation();
  const isChildActive = INCIDENT_PATHS.some((path) => location.pathname.startsWith(path));
  const [manualOpen, setManualOpen] = useState(null);
  const open = manualOpen === null ? isChildActive : manualOpen;

  return (
    <div className="app-nav-group">
      <button
        type="button"
        className={`app-nav-group-toggle${isChildActive ? ' active' : ''}`}
        onClick={() => setManualOpen(!open)}
        aria-expanded={open}
      >
        <IssueIcon />
        Incidents
        <ChevronIcon open={open} />
      </button>
      {open && (
        <div className="app-nav-group-items">
          <NavLink to="/admin/incidents" end>
            <IssueIcon />
            Incidents
          </NavLink>
          <NavLink to="/admin/incidents/analytics">
            <IssueIcon />
            Analytics
          </NavLink>
        </div>
      )}
    </div>
  );
}

function HealthNavGroup() {
  const location = useLocation();
  const isChildActive = HEALTH_PATHS.some((path) => location.pathname.startsWith(path));
  const [manualOpen, setManualOpen] = useState(null);
  const open = manualOpen === null ? isChildActive : manualOpen;

  return (
    <div className="app-nav-group">
      <button
        type="button"
        className={`app-nav-group-toggle${isChildActive ? ' active' : ''}`}
        onClick={() => setManualOpen(!open)}
        aria-expanded={open}
      >
        <HealthIcon />
        Health
        <ChevronIcon open={open} />
      </button>
      {open && (
        <div className="app-nav-group-items">
          <NavLink to="/admin/health" end>
            <HealthIcon />
            Health Records
          </NavLink>
          <NavLink to="/admin/health/analytics">
            <HealthIcon />
            Analytics
          </NavLink>
        </div>
      )}
    </div>
  );
}


function StaffNavGroup() {
  const location = useLocation();
  const isChildActive = STAFF_PATHS.some((path) => location.pathname.startsWith(path));
  const [manualOpen, setManualOpen] = useState(null);
  const open = manualOpen === null ? isChildActive : manualOpen;

  return (
    <div className="app-nav-group">
      <button
        type="button"
        className={`app-nav-group-toggle${isChildActive ? ' active' : ''}`}
        onClick={() => setManualOpen(!open)}
        aria-expanded={open}
      >
        <StaffIcon />
        Staff
        <ChevronIcon open={open} />
      </button>
      {open && (
        <div className="app-nav-group-items">
          <NavLink to="/admin/staff" end>
            <StaffIcon />
            Staff
          </NavLink>
          <NavLink to="/admin/staff/separations">
            <StaffIcon />
            Separations
          </NavLink>
          <NavLink to="/admin/staff/list-report">
            <StaffIcon />
            Staff List Report
          </NavLink>
          <NavLink to="/admin/staff/attrition-report">
            <StaffIcon />
            Attrition Report
          </NavLink>
        </div>
      )}
    </div>
  );
}

function TransportNavGroup() {
  const location = useLocation();
  const isChildActive = TRANSPORT_PATHS.some((path) => location.pathname.startsWith(path));
  const [manualOpen, setManualOpen] = useState(null);
  const open = manualOpen === null ? isChildActive : manualOpen;

  return (
    <div className="app-nav-group">
      <button
        type="button"
        className={`app-nav-group-toggle${isChildActive ? ' active' : ''}`}
        onClick={() => setManualOpen(!open)}
        aria-expanded={open}
      >
        <TransportIcon />
        Transport
        <ChevronIcon open={open} />
      </button>
      {open && (
        <div className="app-nav-group-items">
          <NavLink to="/admin/transport/vehicles">
            <TransportIcon />
            Vehicles
          </NavLink>
          <NavLink to="/admin/transport/routes">
            <TransportIcon />
            Routes
          </NavLink>
          <NavLink to="/admin/transport/live">
            <TransportIcon />
            Live Fleet
          </NavLink>
          <NavLink to="/admin/transport/subscriptions">
            <TransportIcon />
            Subscriptions
          </NavLink>
          <NavLink to="/admin/transport/roster">
            <TransportIcon />
            Roster
          </NavLink>
          <NavLink to="/admin/transport/pickup-records">
            <TransportIcon />
            Pickup Records
          </NavLink>
          <NavLink to="/admin/transport/pickup-report">
            <TransportIcon />
            Pickup Report
          </NavLink>
          <NavLink to="/admin/transport/dropoff-recording">
            <TransportIcon />
            Drop-off Recording
          </NavLink>
          <NavLink to="/admin/transport/dropoff-report">
            <TransportIcon />
            Drop-off Report
          </NavLink>
          <NavLink to="/admin/transport/dropoff-history">
            <TransportIcon />
            Drop-off History
          </NavLink>
          <NavLink to="/admin/transport/dropoff-analytics">
            <TransportIcon />
            Drop-off Analytics
          </NavLink>
          <NavLink to="/admin/transport/driver-activity">
            <TransportIcon />
            Driver Activity History
          </NavLink>
          <NavLink to="/admin/transport/billing">
            <TransportIcon />
            Billing
          </NavLink>
          <NavLink to="/admin/transport/payments">
            <TransportIcon />
            Payments
          </NavLink>
          <NavLink to="/admin/transport/debtors">
            <TransportIcon />
            Debtors
          </NavLink>
          <NavLink to="/admin/transport/statement">
            <TransportIcon />
            Statement
          </NavLink>
        </div>
      )}
    </div>
  );
}

export function AppLayout() {
  const { user, isPlatform, hasRole, logout } = useAuth();
  useTenantAccent();
  // Off-canvas on phones/small tablets — with this many nav groups, the
  // generic .app-shell collapse (a horizontally-scrolling strip) has
  // nowhere near enough room to work with. Closed by default; the mobile
  // top bar's hamburger opens it, a backdrop click / Escape / following a
  // link all close it again.
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const brandName = isPlatform ? 'VX School' : user?.schoolName || 'Your School';
  const brandLogo = !isPlatform && user?.schoolLogoUrl || null;
  const isSchoolAdmin = hasRole('SCHOOL_ADMIN');
  // Accountant/Headmaster don't get the full SCHOOL_ADMIN nav, but still
  // need to reach Financials — checked separately rather than folded into
  // isSchoolAdmin's block below.
  const canSeeFinancials = isSchoolAdmin || hasRole('ACCOUNTANT', 'HEAD_TEACHER');
  const canSeeLevies = isSchoolAdmin || hasRole('ACCOUNTANT', 'HEAD_TEACHER');
  // Visible to whoever can request OR approve an expense — the finer
  // per-row "is this yours to act on" distinction is handled inside the
  // page itself.
  const canSeeExpenses = isSchoolAdmin || hasRole('ACCOUNTANT', 'ADMINISTRATOR', 'HEAD_TEACHER');
  const canSeeMessaging = isSchoolAdmin || hasRole('HEAD_TEACHER');
  const canSeeAssessment = isSchoolAdmin || hasRole('HEAD_TEACHER', 'TEACHER');
  const canSeeIncidents = isSchoolAdmin || hasRole('HEAD_TEACHER');
  const canSeeHealth = isSchoolAdmin || hasRole('ADMINISTRATOR', 'HEAD_TEACHER');
  // Drop-off recording happens live, in the field, by whoever's riding the
  // bus — not necessarily a SCHOOL_ADMIN. Admins reach it via the Transport
  // menu (TransportNavGroup) instead of this standalone link, so it's only
  // shown here for the non-admin roles that can record but don't get the
  // full Transport menu.
  const canRecordDropoff = !isSchoolAdmin && hasRole('HEAD_TEACHER', 'TEACHER');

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

      <aside className={`app-sidebar${mobileNavOpen ? ' app-sidebar-open' : ''}`}>
        <div className="app-brand">
          <span className="app-brand-mark">
            {brandLogo ? <img src={brandLogo} alt="" /> : <SchoolMarkIcon />}
          </span>
          <span className="app-brand-name">{brandName}</span>
        </div>

        <nav className="app-nav" onClick={(e) => { if (e.target.closest('a')) setMobileNavOpen(false); }}>
          {isPlatform ? (
            <>
              <NavLink to="/platform/schools">
                <BuildingsIcon />
                Schools
              </NavLink>
              <NavLink to="/platform/analytics">
                <AnalyticsIcon />
                Analytics
              </NavLink>
              <NavLink to="/platform/statutory-settings">
                <SetupIcon />
                Statutory Settings
              </NavLink>
            </>
          ) : (
            <>
              <NavLink to="/admin/dashboard" end>
                <DashboardIcon />
                Dashboard
              </NavLink>
              <NavLink to="/admin/my-payslips">
                <PayrollIcon />
                My Payslips
              </NavLink>
              <NavLink to="/admin/notifications">
                <NotificationIcon />
                Notifications
                {unreadNotificationCount > 0 && <span className="nav-badge">{unreadNotificationCount}</span>}
              </NavLink>
              {canRecordDropoff && (
                <NavLink to="/admin/transport/dropoff-recording">
                  <TransportIcon />
                  Record Drop-off
                </NavLink>
              )}
              {isSchoolAdmin && (
                <>
                  <StudentNavGroup />
                  <StaffNavGroup />
                  <NavLink to="/admin/duty-roster">
                    <RosterIcon />
                    Duty Roster
                  </NavLink>
                  <TransportNavGroup />
                  <NavLink to="/admin/users">
                    <UsersIcon />
                    Users
                  </NavLink>
                </>
              )}
              {canSeeAssessment && <AcademicsNavGroup />}
              {(canSeeFinancials || canSeeLevies || canSeeExpenses) && <FinancialsNavGroup />}
              {isSchoolAdmin && <SetupNavGroup />}
              {canSeeMessaging && (
                <NavLink to="/admin/announcements">
                  <AnnouncementIcon />
                  Announcements
                </NavLink>
              )}
              {canSeeMessaging && (
                <NavLink to="/admin/newsletters">
                  <NewsletterIcon />
                  Newsletters
                </NavLink>
              )}
              {canSeeMessaging && (
                <NavLink to="/admin/issues">
                  <IssueIcon />
                  Issues
                  {openIssueCount > 0 && <span className="nav-badge">{openIssueCount}</span>}
                </NavLink>
              )}
              {canSeeMessaging && <MessagingNavGroup />}
              {canSeeAssessment && (
                <NavLink to="/admin/students/birthdays">
                  <BirthdayIcon />
                  Birthdays
                </NavLink>
              )}
              {canSeeIncidents && <IncidentsNavGroup />}
              {canSeeHealth && <HealthNavGroup />}
            </>
          )}
        </nav>

        <div className="app-sidebar-footer">
          <span className="app-user-email">{user?.email}</span>
          <div className="app-sidebar-footer-row">
            <ThemeToggle />
            <button type="button" onClick={logout}>
              <LogoutIcon />
              Log out
            </button>
          </div>
        </div>
      </aside>

      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}
