// Every role a login can be assigned, and the labels shown for them
// throughout the app (Staff login creation, Users, and the User Access
// matrix all shared this list as separate copies before — this is the one
// source of truth now).
export const ASSIGNABLE_ROLES = ['SCHOOL_ADMIN', 'ADMINISTRATOR', 'HEAD_TEACHER', 'TEACHER', 'ACCOUNTANT', 'DRIVER'];

export const ROLE_LABELS = {
  SCHOOL_ADMIN: 'System Admin',
  ADMINISTRATOR: 'Administrator',
  HEAD_TEACHER: 'Headmaster',
  TEACHER: 'Teacher',
  ACCOUNTANT: 'Accountant',
  DRIVER: 'Driver',
};

// SCHOOL_ADMIN always has full access, hardcoded on the backend — it never
// appears in the editable User Access matrix, so a school can never lock its
// own admins out.
export const EDITABLE_ROLES = ASSIGNABLE_ROLES.filter((role) => role !== 'SCHOOL_ADMIN');

// A school-defined custom role's stored name is already normalized
// (UPPER_SNAKE_CASE, same convention as the built-ins — see
// backend/src/modules/roles/service.js#normalizeRoleName) but isn't in
// ROLE_LABELS, so it has no special display label of its own — this turns
// e.g. "FRONT_DESK" back into "Front Desk" for display, same shape a built-in
// role's label would take if it followed the mechanical pattern.
function titleCaseRoleName(name) {
  return name
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function roleDisplayLabel(name) {
  return ROLE_LABELS[name] || titleCaseRoleName(name);
}

// Mirrors backend/src/config/permissions.js's LEVELS exactly — keep the two
// in sync by hand (this codebase has no shared codegen between the two
// apps; see e.g. Staff.POSITIONS/BANKS for the same manual-mirror pattern).
export const LEVELS = ['NONE', 'VIEW', 'CONTRIBUTE', 'MANAGE'];

export const LEVEL_LABELS = {
  NONE: 'No access',
  VIEW: 'View',
  CONTRIBUTE: 'Contribute',
  MANAGE: 'Manage',
};

// Ordinal rank per level, for "does this role's level meet at least X"
// checks — used by AuthContext.jsx#hasModuleAccess (which RoleBasedRoute
// and AppLayout's nav visibility are both built on), mirroring the
// backend's config/permissions.js#LEVEL_RANK exactly.
export const LEVEL_RANK = Object.fromEntries(LEVELS.map((level, index) => [level, index]));

// Shown as the legend on the User Access page. Each level includes
// everything the ones before it can do — Manage implies Contribute and
// View too, not just the module's most sensitive actions on their own.
export const LEVEL_DESCRIPTIONS = {
  NONE: 'The module is hidden — its pages and actions are blocked entirely.',
  VIEW: 'Can see and read this module’s data, but can’t create, edit, or approve anything.',
  CONTRIBUTE: 'Can create and submit the everyday records for this module (e.g. requests, entries, registers), but not approve or manage them.',
  MANAGE: 'Full control of this module, including approvals, edits, and its most sensitive actions.',
};

// Mirrors backend/src/config/permissions.js's MODULES exactly.
export const PERMISSION_MODULES = [
  { key: 'students', label: 'Students', group: 'Students' },
  { key: 'staff', label: 'Staff', group: 'Staff' },
  { key: 'duties', label: 'Duties & Duty Roster', group: 'Staff' },
  { key: 'teacherAssignments', label: 'Teacher Assignments', group: 'Staff' },
  { key: 'academicSetup', label: 'Academic Setup', group: 'Academics' },
  { key: 'subjects', label: 'Subjects', group: 'Academics' },
  { key: 'timetable', label: 'Timetable', group: 'Academics' },
  { key: 'assessment', label: 'Assessment', group: 'Academics' },
  { key: 'activities', label: 'Pre-school Activities', group: 'Academics' },
  { key: 'attendance', label: 'Attendance', group: 'Academics' },
  { key: 'reportCards', label: 'Report Cards', group: 'Academics' },
  { key: 'dataImport', label: 'Data Import', group: 'Academics' },
  { key: 'accounting', label: 'Accounting', group: 'Finance' },
  { key: 'billing', label: 'Billing & Fee Payments', group: 'Finance' },
  { key: 'levies', label: 'Levies', group: 'Finance' },
  { key: 'feesSetup', label: 'Fees Setup', group: 'Finance' },
  { key: 'budgeting', label: 'Budgeting', group: 'Finance' },
  { key: 'fixedAssets', label: 'Fixed Assets', group: 'Finance' },
  { key: 'expenses', label: 'Expenses', group: 'Finance' },
  { key: 'inventory', label: 'Inventory', group: 'Finance' },
  { key: 'pettyCash', label: 'Petty Cash', group: 'Finance' },
  { key: 'payroll', label: 'Payroll', group: 'Finance' },
  { key: 'transportManagement', label: 'Transport Management', group: 'Transport' },
  { key: 'driverOperations', label: 'Driver Operations', group: 'Transport' },
  { key: 'health', label: 'Health', group: 'Health & Discipline' },
  { key: 'incidents', label: 'Incidents', group: 'Health & Discipline' },
  { key: 'communications', label: 'Communications', group: 'Communications' },
  { key: 'schoolSettings', label: 'School Settings', group: 'Settings' },
];
