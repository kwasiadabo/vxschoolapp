import { Route, Routes } from 'react-router-dom';
import { AppLayout } from './app/AppLayout';
import { ParentLayout } from './app/ParentLayout';
import { RoleBasedRoute } from './app/RoleBasedRoute';
import { NotFoundRedirect } from './app/NotFoundRedirect';
import { RequireActiveSchool } from './app/RequireActiveSchool';
import { RequirePasswordChange } from './app/RequirePasswordChange';
import { LandingPage } from './features/marketing/LandingPage';
import { OnboardingPage } from './features/onboarding/OnboardingPage';
import { LoginPage } from './features/auth/LoginPage';
import { ForgotPasswordPage } from './features/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './features/auth/ResetPasswordPage';
import { ChangePasswordPage } from './features/auth/ChangePasswordPage';
import { ForbiddenPage } from './features/auth/ForbiddenPage';
import { SchoolsPage } from './features/platform/SchoolsPage';
import { AnalyticsPage } from './features/platform/AnalyticsPage';
import { PlatformStatutorySettingsPage } from './features/platform/StatutorySettingsPage';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { AcademicYearsPage } from './features/academic/AcademicYearsPage';
import { ClassesPage } from './features/academic/ClassesPage';
import { SubjectsPage } from './features/subjects/SubjectsPage';
import { ActivitiesSetupPage } from './features/activities/ActivitiesSetupPage';
import { ActivityRatingPage } from './features/activities/ActivityRatingPage';
import { StaffPage } from './features/staff/StaffPage';
import { SeparationsPage } from './features/staff/SeparationsPage';
import { StaffProfilePage } from './features/staff/StaffProfilePage';
import { StaffListReportPage } from './features/staff/StaffListReportPage';
import { StaffAttritionReportPage } from './features/staff/StaffAttritionReportPage';
import { AdmissionPage } from './features/students/AdmissionPage';
import { EnrollmentPage } from './features/students/EnrollmentPage';
import { DirectoryPage } from './features/students/DirectoryPage';
import { StudentProfilePage } from './features/students/StudentProfilePage';
import { StudentFullHistoryPage } from './features/students/StudentFullHistoryPage';
import { UpcomingBirthdaysPage } from './features/students/UpcomingBirthdaysPage';
import { ClassAssignmentPage } from './features/students/ClassAssignmentPage';
import { PromotionPage } from './features/students/PromotionPage';
import { GraduationPage } from './features/students/GraduationPage';
import { BulkImportPage } from './features/dataImport/BulkImportPage';
import { TransferWithdrawalPage } from './features/students/TransferWithdrawalPage';
import { TeacherAssignmentsPage } from './features/assignments/TeacherAssignmentsPage';
import { StaffDutyPage } from './features/duties/StaffDutyPage';
import { FeesPage } from './features/fees/FeesPage';
import { DutyRosterPage } from './features/duties/DutyRosterPage';
import { UsersPage } from './features/users/UsersPage';
import { UserAccessPage } from './features/users/UserAccessPage';
import { SchoolSettingsPage } from './features/schoolSettings/SchoolSettingsPage';
import { GradingSettingsPage } from './features/schoolSettings/GradingSettingsPage';
import { SiblingDiscountSettingsPage } from './features/schoolSettings/SiblingDiscountSettingsPage';
import { ChoosePlanPage } from './features/billing/ChoosePlanPage';
import { PayTrainingPage } from './features/billing/PayTrainingPage';
import { BillingCallbackPage } from './features/billing/BillingCallbackPage';
import { PaymentHistoryPage } from './features/billing/PaymentHistoryPage';
import { BillingPage } from './features/financials/BillingPage';
import { ViewBillsPage } from './features/financials/ViewBillsPage';
import { BillAnalyticsPage } from './features/financials/BillAnalyticsPage';
import { FeePaymentsPage } from './features/financials/FeePaymentsPage';
import { PaymentAnalyticsPage } from './features/financials/PaymentAnalyticsPage';
import { BillsReportPage } from './features/financials/BillsReportPage';
import { PaymentsReportPage } from './features/financials/PaymentsReportPage';
import { StudentStatementReportPage } from './features/financials/StudentStatementReportPage';
import { DebtorsReportPage } from './features/financials/DebtorsReportPage';
import { AdmissionPaymentsReportPage } from './features/students/AdmissionPaymentsReportPage';
import { LeviesPage } from './features/levies/LeviesPage';
import { CollectLeviesPage } from './features/levies/CollectLeviesPage';
import { LevyPaymentsReportPage } from './features/levies/LevyPaymentsReportPage';
import { LevyCollectionPage } from './features/levies/LevyCollectionPage';
import { TakeLevyFeesPage } from './features/levies/TakeLevyFeesPage';
import { LevyPeriodReportPage } from './features/levies/LevyPeriodReportPage';
import { ExpenseItemsPage } from './features/expenses/ExpenseItemsPage';
import { ChartOfAccountsPage } from './features/accounting/ChartOfAccountsPage';
import { CashAccountsPage } from './features/accounting/CashAccountsPage';
import { CashAccountStatementPage } from './features/accounting/CashAccountStatementPage';
import { JournalEntriesPage } from './features/accounting/JournalEntriesPage';
import { StatementsPage } from './features/accounting/StatementsPage';
import { APAgingPage } from './features/accounting/APAgingPage';
import { ReversalsReportPage } from './features/accounting/ReversalsReportPage';
import { BankTransactionsPage } from './features/accounting/BankTransactionsPage';
import { BankReconciliationPage } from './features/accounting/BankReconciliationPage';
import { BankReconciliationReportPage } from './features/accounting/BankReconciliationReportPage';
import { PettyCashPage } from './features/pettyCash/PettyCashPage';
import { PettyCashReportPage } from './features/pettyCash/PettyCashReportPage';
import { StaffSalaryPage } from './features/payroll/StaffSalaryPage';
import { PayrollRunsPage } from './features/payroll/PayrollRunsPage';
import { StatutoryRemittancesPage } from './features/payroll/StatutoryRemittancesPage';
import { MyPayslipsPage } from './features/payroll/MyPayslipsPage';
import { NotificationsPage } from './features/notifications/NotificationsPage';
import { StatutorySettingsPage } from './features/payroll/StatutorySettingsPage';
import { PayrollAnalyticsPage } from './features/payroll/PayrollAnalyticsPage';
import { FixedAssetsPage } from './features/fixedAssets/FixedAssetsPage';
import { BudgetsPage } from './features/budgeting/BudgetsPage';
import { ExpenseRequestsPage } from './features/expenses/ExpenseRequestsPage';
import { ExpenseReportPage } from './features/expenses/ExpenseReportPage';
import { ExpenseAnalyticsPage } from './features/expenses/ExpenseAnalyticsPage';
import { InventoryItemsPage } from './features/inventory/InventoryItemsPage';
import { InventoryRequestsPage } from './features/inventory/InventoryRequestsPage';
import { InventoryAnalyticsPage } from './features/inventory/InventoryAnalyticsPage';
import { InventoryReportPage } from './features/inventory/InventoryReportPage';
import { TimetablePeriodsPage } from './features/timetable/TimetablePeriodsPage';
import { TimetablePage } from './features/timetable/TimetablePage';
import { VehiclesPage } from './features/transport/VehiclesPage';
import { RoutesPage } from './features/transport/RoutesPage';
import { TransportSubscriptionsPage } from './features/transport/TransportSubscriptionsPage';
import { TransportRosterPage } from './features/transport/TransportRosterPage';
import { PickupRecordsPage } from './features/transport/PickupRecordsPage';
import { PickupReportPage } from './features/transport/PickupReportPage';
import { DropoffRecordingPage } from './features/transport/DropoffRecordingPage';
import { DropoffReportPage } from './features/transport/DropoffReportPage';
import { DropoffHistoryPage } from './features/transport/DropoffHistoryPage';
import { DropoffAnalyticsPage } from './features/transport/DropoffAnalyticsPage';
import { DriverActivityHistoryPage } from './features/transport/DriverActivityHistoryPage';
import { DriverTripPage } from './features/transport/DriverTripPage';
import { LiveFleetPage } from './features/transport/LiveFleetPage';
import { TransportBillingPage } from './features/transport/TransportBillingPage';
import { TransportPaymentsPage } from './features/transport/TransportPaymentsPage';
import { TransportDebtorsPage } from './features/transport/TransportDebtorsPage';
import { TransportStatementPage } from './features/transport/TransportStatementPage';
import { ComposePage } from './features/messaging/ComposePage';
import { MessageHistoryPage } from './features/messaging/MessageHistoryPage';
import { ClassworkScoresPage, ProjectScoresPage } from './features/assessment/AssessmentGridPage';
import { ExamScorePage } from './features/assessment/ExamScorePage';
import { MarkSheetReportPage } from './features/assessment/MarkSheetReportPage';
import { ExamAnalyticsPage } from './features/assessment/ExamAnalyticsPage';
import { SubjectTrendPage } from './features/assessment/SubjectTrendPage';
import { MyExamAnalyticsPage } from './features/assessment/MyExamAnalyticsPage';
import { AttendanceRegisterPage } from './features/attendance/AttendanceRegisterPage';
import { AttendanceReportPage } from './features/attendance/AttendanceReportPage';
import { AttendanceAnalyticsPage } from './features/attendance/AttendanceAnalyticsPage';
import { MyAttendanceAnalyticsPage } from './features/attendance/MyAttendanceAnalyticsPage';
import { DailyAttendanceOverviewPage } from './features/attendance/DailyAttendanceOverviewPage';
import { IncidentsPage } from './features/incidents/IncidentsPage';
import { IncidentAnalyticsPage } from './features/incidents/IncidentAnalyticsPage';
import { HealthPage } from './features/health/HealthPage';
import { HealthAnalyticsPage } from './features/health/HealthAnalyticsPage';
import { ReportCardPage } from './features/reportCards/ReportCardPage';
import { RemarksFormPage } from './features/reportCards/RemarksFormPage';
import { ParentHomePage } from './features/parentPortal/ParentHomePage';
import { ParentNewslettersPage } from './features/parentPortal/ParentNewslettersPage';
import { MyChildrenPage } from './features/parentPortal/MyChildrenPage';
import { WardProfilePage } from './features/parentPortal/WardProfilePage';
import { ChildReportCardPage } from './features/parentPortal/ChildReportCardPage';
import { ChildBillsPage } from './features/parentPortal/ChildBillsPage';
import { ChildLeviesPage } from './features/parentPortal/ChildLeviesPage';
import { ChildBillingPage } from './features/parentPortal/ChildBillingPage';
import { ChildAttendancePage } from './features/parentPortal/ChildAttendancePage';
import { ChildIncidentsPage } from './features/parentPortal/ChildIncidentsPage';
import { ChildHealthPage } from './features/parentPortal/ChildHealthPage';
import { ChildTransportPage } from './features/parentPortal/ChildTransportPage';
import { ChildTransportHistoryPage } from './features/parentPortal/ChildTransportHistoryPage';
import { ParentIssuesPage } from './features/parentPortal/ParentIssuesPage';
import { NewIssuePage } from './features/parentPortal/NewIssuePage';
import { ParentIssueThreadPage } from './features/parentPortal/ParentIssueThreadPage';
import { AnnouncementsPage } from './features/announcements/AnnouncementsPage';
import { NewslettersPage } from './features/newsletters/NewslettersPage';
import { IssuesPage } from './features/issues/IssuesPage';
import { IssueDetailPage } from './features/issues/IssueDetailPage';

// Every role a logged-in user of a school (as opposed to the platform) can
// have — used to gate routes that any staff member should be able to reach,
// as distinct from the SCHOOL_ADMIN-only management screens.
const SCHOOL_ROLES = ['SCHOOL_ADMIN', 'ADMINISTRATOR', 'HEAD_TEACHER', 'TEACHER', 'ACCOUNTANT'];

// Roles that can prepare/confirm bills and manage student ledgers.
const BILLING_ROLES = ['SCHOOL_ADMIN', 'ACCOUNTANT', 'HEAD_TEACHER'];

// Roles that can actually move money on payroll's behalf (pay a run, record
// a statutory remittance) — mirrors payroll/routes.js's payRoles. Narrower
// than BILLING_ROLES: HEAD_TEACHER can view payroll but not remit to GRA/SSNIT.
const PAYROLL_PAY_ROLES = ['SCHOOL_ADMIN', 'ACCOUNTANT'];

// General school-communication authority — deliberately narrower than
// BILLING_ROLES (no ACCOUNTANT): broadcasting arbitrary messages to all
// parents/teachers isn't a billing action, even though the debt-reminder
// action on the Debtors Report is (and stays under BILLING_ROLES).
const MESSAGING_ROLES = ['SCHOOL_ADMIN', 'HEAD_TEACHER'];

// First area a plain TEACHER account can reach — scoring is restricted
// server-side to their own assigned classes/subjects (see assessment/service.js).
const ASSESSMENT_ROLES = ['SCHOOL_ADMIN', 'HEAD_TEACHER', 'TEACHER'];

// Whole-school, cross-class reporting (exam + attendance analytics) —
// oversight-only, narrower than ASSESSMENT_ROLES/attendanceRoles since a
// plain TEACHER is otherwise scoped to their own class/subject.
const ANALYTICS_ROLES = ['SCHOOL_ADMIN', 'HEAD_TEACHER'];

// Health records: SCHOOL_ADMIN/ADMINISTRATOR can record entries, HEAD_TEACHER
// gets read-only oversight (enforced server-side; HealthPage also hides the
// write actions for a plain HEAD_TEACHER) — see health/routes.js.
const HEALTH_ROLES = ['SCHOOL_ADMIN', 'ADMINISTRATOR', 'HEAD_TEACHER'];

// Whoever can request OR approve an expense — the finer "is this your own
// request" distinction is enforced inside the page/backend, not by route.
const EXPENSE_ROLES = ['SCHOOL_ADMIN', 'ACCOUNTANT', 'ADMINISTRATOR', 'HEAD_TEACHER'];

// Whoever can request OR approve a consumable — same shape as EXPENSE_ROLES.
const INVENTORY_ROLES = ['SCHOOL_ADMIN', 'ACCOUNTANT', 'ADMINISTRATOR', 'HEAD_TEACHER'];

// Whoever can view/edit a class's weekly timetable grid.
const TIMETABLE_ROLES = ['SCHOOL_ADMIN', 'HEAD_TEACHER'];

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/onboarding" element={<OnboardingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route
        path="/change-password"
        element={
          <RoleBasedRoute>
            <ChangePasswordPage />
          </RoleBasedRoute>
        }
      />
      <Route path="/403" element={<ForbiddenPage />} />

      <Route
        path="/billing/choose-plan"
        element={
          <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
            <ChoosePlanPage />
          </RoleBasedRoute>
        }
      />
      <Route
        path="/billing/pay-training"
        element={
          <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
            <PayTrainingPage />
          </RoleBasedRoute>
        }
      />
      <Route
        path="/billing/callback"
        element={
          <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
            <BillingCallbackPage />
          </RoleBasedRoute>
        }
      />

      <Route
        element={
          <RoleBasedRoute>
            <RequirePasswordChange>
              <RequireActiveSchool>
                <AppLayout />
              </RequireActiveSchool>
            </RequirePasswordChange>
          </RoleBasedRoute>
        }
      >
        <Route
          path="/platform/schools"
          element={
            <RoleBasedRoute roles={['SUPER_ADMIN']}>
              <SchoolsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/platform/analytics"
          element={
            <RoleBasedRoute roles={['SUPER_ADMIN']}>
              <AnalyticsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/platform/statutory-settings"
          element={
            <RoleBasedRoute roles={['SUPER_ADMIN']}>
              <PlatformStatutorySettingsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/dashboard"
          element={
            <RoleBasedRoute roles={SCHOOL_ROLES}>
              <DashboardPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/academic-years"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <AcademicYearsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/classes"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <ClassesPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/subjects"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <SubjectsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/setup/activities"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <ActivitiesSetupPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/assessment/activity-ratings"
          element={
            <RoleBasedRoute roles={ASSESSMENT_ROLES}>
              <ActivityRatingPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/staff"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <StaffPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/staff/separations"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <SeparationsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/staff/:staffId"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <StaffProfilePage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/staff/list-report"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <StaffListReportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/staff/attrition-report"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <StaffAttritionReportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/data-import"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <BulkImportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/students/admission"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <AdmissionPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/students/enrollment"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <EnrollmentPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/students/directory"
          element={
            <RoleBasedRoute roles={BILLING_ROLES}>
              <DirectoryPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/students/directory/:studentId"
          element={
            <RoleBasedRoute roles={BILLING_ROLES}>
              <StudentProfilePage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/students/directory/:studentId/history"
          element={
            <RoleBasedRoute roles={BILLING_ROLES}>
              <StudentFullHistoryPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/students/birthdays"
          element={
            <RoleBasedRoute roles={ASSESSMENT_ROLES}>
              <UpcomingBirthdaysPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/students/class-assignment"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <ClassAssignmentPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/students/promotion"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <PromotionPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/students/graduation"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <GraduationPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/students/transfer-withdrawal"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <TransferWithdrawalPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/teacher-assignments"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <TeacherAssignmentsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/timetable-periods"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <TimetablePeriodsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/timetable"
          element={
            <RoleBasedRoute roles={TIMETABLE_ROLES}>
              <TimetablePage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/transport/vehicles"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <VehiclesPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/transport/routes"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <RoutesPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/transport/subscriptions"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <TransportSubscriptionsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/transport/roster"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <TransportRosterPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/transport/pickup-records"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <PickupRecordsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/transport/pickup-report"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <PickupReportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/transport/dropoff-recording"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN', 'HEAD_TEACHER', 'TEACHER']}>
              <DropoffRecordingPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/transport/dropoff-report"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <DropoffReportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/transport/dropoff-history"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <DropoffHistoryPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/transport/dropoff-analytics"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <DropoffAnalyticsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/transport/driver-activity"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <DriverActivityHistoryPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/transport/billing"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <TransportBillingPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/transport/payments"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <TransportPaymentsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/transport/debtors"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <TransportDebtorsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/transport/statement"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <TransportStatementPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/transport/live"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <LiveFleetPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/staff-duty"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <StaffDutyPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/fees"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <FeesPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/expense-items"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <ExpenseItemsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/financials/billing"
          element={
            <RoleBasedRoute roles={BILLING_ROLES}>
              <BillingPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/financials/bills"
          element={
            <RoleBasedRoute roles={BILLING_ROLES}>
              <ViewBillsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/financials/bill-analytics"
          element={
            <RoleBasedRoute roles={BILLING_ROLES}>
              <BillAnalyticsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/financials/fee-payments"
          element={
            <RoleBasedRoute roles={BILLING_ROLES}>
              <FeePaymentsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/financials/payment-analytics"
          element={
            <RoleBasedRoute roles={BILLING_ROLES}>
              <PaymentAnalyticsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/financials/reports/bills"
          element={
            <RoleBasedRoute roles={BILLING_ROLES}>
              <BillsReportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/financials/reports/payments"
          element={
            <RoleBasedRoute roles={BILLING_ROLES}>
              <PaymentsReportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/financials/reports/student-statement"
          element={
            <RoleBasedRoute roles={BILLING_ROLES}>
              <StudentStatementReportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/financials/reports/debtors"
          element={
            <RoleBasedRoute roles={BILLING_ROLES}>
              <DebtorsReportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/financials/reports/admission-payments"
          element={
            <RoleBasedRoute roles={BILLING_ROLES}>
              <AdmissionPaymentsReportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/levies"
          element={
            <RoleBasedRoute roles={BILLING_ROLES}>
              <LeviesPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/levies/collect"
          element={
            <RoleBasedRoute roles={BILLING_ROLES}>
              <CollectLeviesPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/levies/reports/payments"
          element={
            <RoleBasedRoute roles={BILLING_ROLES}>
              <LevyPaymentsReportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/levies/:id"
          element={
            <RoleBasedRoute roles={BILLING_ROLES}>
              <LevyCollectionPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/levies/:id/take-fees"
          element={
            <RoleBasedRoute roles={BILLING_ROLES}>
              <TakeLevyFeesPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/levies/:id/period-report"
          element={
            <RoleBasedRoute roles={BILLING_ROLES}>
              <LevyPeriodReportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/expenses"
          element={
            <RoleBasedRoute roles={EXPENSE_ROLES}>
              <ExpenseRequestsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/expenses/analytics"
          element={
            <RoleBasedRoute roles={EXPENSE_ROLES}>
              <ExpenseAnalyticsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/expenses/report"
          element={
            <RoleBasedRoute roles={EXPENSE_ROLES}>
              <ExpenseReportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/inventory"
          element={
            <RoleBasedRoute roles={INVENTORY_ROLES}>
              <InventoryRequestsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/inventory-items"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <InventoryItemsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/inventory/analytics"
          element={
            <RoleBasedRoute roles={INVENTORY_ROLES}>
              <InventoryAnalyticsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/inventory/report"
          element={
            <RoleBasedRoute roles={INVENTORY_ROLES}>
              <InventoryReportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/accounting/chart-of-accounts"
          element={
            <RoleBasedRoute roles={BILLING_ROLES}>
              <ChartOfAccountsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/accounting/cash-accounts"
          element={
            <RoleBasedRoute roles={BILLING_ROLES}>
              <CashAccountsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/accounting/cash-accounts/:id/statement"
          element={
            <RoleBasedRoute roles={BILLING_ROLES}>
              <CashAccountStatementPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/accounting/bank-transactions"
          element={
            <RoleBasedRoute roles={BILLING_ROLES}>
              <BankTransactionsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/accounting/bank-reconciliation"
          element={
            <RoleBasedRoute roles={BILLING_ROLES}>
              <BankReconciliationPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/accounting/bank-reconciliation/:id/report"
          element={
            <RoleBasedRoute roles={BILLING_ROLES}>
              <BankReconciliationReportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/accounting/journal-entries"
          element={
            <RoleBasedRoute roles={BILLING_ROLES}>
              <JournalEntriesPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/accounting/statements"
          element={
            <RoleBasedRoute roles={BILLING_ROLES}>
              <StatementsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/accounting/ap-aging"
          element={
            <RoleBasedRoute roles={BILLING_ROLES}>
              <APAgingPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/accounting/reversals-report"
          element={
            <RoleBasedRoute roles={BILLING_ROLES}>
              <ReversalsReportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/accounting/petty-cash"
          element={
            <RoleBasedRoute roles={EXPENSE_ROLES}>
              <PettyCashPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/accounting/petty-cash/report"
          element={
            <RoleBasedRoute roles={EXPENSE_ROLES}>
              <PettyCashReportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/payroll/staff-salary"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <StaffSalaryPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/payroll/runs"
          element={
            <RoleBasedRoute roles={BILLING_ROLES}>
              <PayrollRunsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/payroll/statutory-remittances"
          element={
            <RoleBasedRoute roles={PAYROLL_PAY_ROLES}>
              <StatutoryRemittancesPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/payroll/statutory-settings"
          element={
            <RoleBasedRoute roles={BILLING_ROLES}>
              <StatutorySettingsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/payroll/analytics"
          element={
            <RoleBasedRoute roles={BILLING_ROLES}>
              <PayrollAnalyticsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/my-payslips"
          element={
            <RoleBasedRoute roles={SCHOOL_ROLES}>
              <MyPayslipsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/notifications"
          element={
            <RoleBasedRoute roles={SCHOOL_ROLES}>
              <NotificationsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/fixed-assets"
          element={
            <RoleBasedRoute roles={BILLING_ROLES}>
              <FixedAssetsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/budgets"
          element={
            <RoleBasedRoute roles={BILLING_ROLES}>
              <BudgetsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/announcements"
          element={
            <RoleBasedRoute roles={MESSAGING_ROLES}>
              <AnnouncementsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/newsletters"
          element={
            <RoleBasedRoute roles={MESSAGING_ROLES}>
              <NewslettersPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/issues"
          element={
            <RoleBasedRoute roles={MESSAGING_ROLES}>
              <IssuesPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/issues/:id"
          element={
            <RoleBasedRoute roles={MESSAGING_ROLES}>
              <IssueDetailPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/messaging/compose"
          element={
            <RoleBasedRoute roles={MESSAGING_ROLES}>
              <ComposePage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/messaging/history"
          element={
            <RoleBasedRoute roles={MESSAGING_ROLES}>
              <MessageHistoryPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/assessment/classwork"
          element={
            <RoleBasedRoute roles={ASSESSMENT_ROLES}>
              <ClassworkScoresPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/assessment/projects"
          element={
            <RoleBasedRoute roles={ASSESSMENT_ROLES}>
              <ProjectScoresPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/assessment/exam-scores"
          element={
            <RoleBasedRoute roles={ASSESSMENT_ROLES}>
              <ExamScorePage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/assessment/reports/mark-sheet"
          element={
            <RoleBasedRoute roles={ASSESSMENT_ROLES}>
              <MarkSheetReportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/assessment/analytics"
          element={
            <RoleBasedRoute roles={ANALYTICS_ROLES}>
              <ExamAnalyticsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/assessment/my-analytics"
          element={
            <RoleBasedRoute roles={['TEACHER']}>
              <MyExamAnalyticsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/assessment/subject-trend"
          element={
            <RoleBasedRoute roles={ASSESSMENT_ROLES}>
              <SubjectTrendPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/attendance/register"
          element={
            <RoleBasedRoute roles={ASSESSMENT_ROLES}>
              <AttendanceRegisterPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/attendance/report"
          element={
            <RoleBasedRoute roles={ASSESSMENT_ROLES}>
              <AttendanceReportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/attendance/analytics"
          element={
            <RoleBasedRoute roles={ANALYTICS_ROLES}>
              <AttendanceAnalyticsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/attendance/daily-overview"
          element={
            <RoleBasedRoute roles={ANALYTICS_ROLES}>
              <DailyAttendanceOverviewPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/attendance/my-analytics"
          element={
            <RoleBasedRoute roles={['TEACHER']}>
              <MyAttendanceAnalyticsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/incidents"
          element={
            <RoleBasedRoute roles={ANALYTICS_ROLES}>
              <IncidentsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/incidents/analytics"
          element={
            <RoleBasedRoute roles={ANALYTICS_ROLES}>
              <IncidentAnalyticsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/health"
          element={
            <RoleBasedRoute roles={HEALTH_ROLES}>
              <HealthPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/health/analytics"
          element={
            <RoleBasedRoute roles={HEALTH_ROLES}>
              <HealthAnalyticsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/report-cards/generate"
          element={
            <RoleBasedRoute roles={ASSESSMENT_ROLES}>
              <ReportCardPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/report-cards/remarks"
          element={
            <RoleBasedRoute roles={ASSESSMENT_ROLES}>
              <RemarksFormPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/duty-roster"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <DutyRosterPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/users"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <UsersPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/user-access"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <UserAccessPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/messaging-settings"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <SchoolSettingsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/billing/history"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <PaymentHistoryPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/settings/grading"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <GradingSettingsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/settings/sibling-discount"
          element={
            <RoleBasedRoute roles={['SCHOOL_ADMIN']}>
              <SiblingDiscountSettingsPage />
            </RoleBasedRoute>
          }
        />
      </Route>

      <Route
        element={
          <RoleBasedRoute roles={['PARENT']}>
            <RequirePasswordChange>
              <RequireActiveSchool>
                <ParentLayout />
              </RequireActiveSchool>
            </RequirePasswordChange>
          </RoleBasedRoute>
        }
      >
        <Route path="/parent/dashboard" element={<ParentHomePage />} />
        <Route path="/parent/newsletters" element={<ParentNewslettersPage />} />
        <Route path="/parent/children" element={<MyChildrenPage />} />
        <Route path="/parent/children/:studentId" element={<WardProfilePage />} />
        <Route path="/parent/children/:studentId/report-card" element={<ChildReportCardPage />} />
        <Route path="/parent/children/:studentId/bills" element={<ChildBillsPage />} />
        <Route path="/parent/children/:studentId/levies" element={<ChildLeviesPage />} />
        <Route path="/parent/children/:studentId/financial-statement" element={<ChildBillingPage />} />
        <Route path="/parent/children/:studentId/attendance" element={<ChildAttendancePage />} />
        <Route path="/parent/children/:studentId/incidents" element={<ChildIncidentsPage />} />
        <Route path="/parent/children/:studentId/health" element={<ChildHealthPage />} />
        <Route path="/parent/children/:studentId/transport" element={<ChildTransportPage />} />
        <Route path="/parent/children/:studentId/transport-history" element={<ChildTransportHistoryPage />} />
        <Route path="/parent/issues" element={<ParentIssuesPage />} />
        <Route path="/parent/issues/new" element={<NewIssuePage />} />
        <Route path="/parent/issues/:id" element={<ParentIssueThreadPage />} />
        <Route path="/parent/notifications" element={<NotificationsPage />} />
      </Route>

      <Route
        path="/driver/my-bus"
        element={
          <RoleBasedRoute roles={['DRIVER']}>
            <RequirePasswordChange>
              <RequireActiveSchool>
                <DriverTripPage />
              </RequireActiveSchool>
            </RequirePasswordChange>
          </RoleBasedRoute>
        }
      />

      <Route path="*" element={<NotFoundRedirect />} />
    </Routes>
  );
}
