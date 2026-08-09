import { Route, Routes } from 'react-router-dom';
import { AppLayout } from './app/AppLayout';
import { ParentLayout } from './app/ParentLayout';
import { RoleBasedRoute } from './app/RoleBasedRoute';
import { NotFoundRedirect } from './app/NotFoundRedirect';
import { RequireActiveSchool } from './app/RequireActiveSchool';
import { RequirePasswordChange } from './app/RequirePasswordChange';
import { LandingPage } from './features/marketing/LandingPage';
import { TenantSitePage } from './features/tenantSite/TenantSitePage';
import { ApplyPage } from './features/admissions/ApplyPage';
import { VerifyApplicantPage } from './features/admissions/VerifyApplicantPage';
import { ApplicantsQueuePage } from './features/admissions/ApplicantsQueuePage';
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
import { ActivityDailyLogPage } from './features/activities/ActivityDailyLogPage';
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
import { IdCardsPage } from './features/students/IdCardsPage';
import { YearbookPage } from './features/students/YearbookPage';
import { ClassAssignmentPage } from './features/students/ClassAssignmentPage';
import { ClassListReportPage } from './features/students/ClassListReportPage';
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
import { PaymentAccountsPage } from './features/schoolSettings/PaymentAccountsPage';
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
import { MyLeaveRequestsPage } from './features/staff/MyLeaveRequestsPage';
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
import { GateLogWorkingPage } from './features/gateLog/GateLogWorkingPage';
import { GateLogDailyReportPage } from './features/gateLog/GateLogDailyReportPage';
import { GateLogSettingsPage } from './features/gateLog/GateLogSettingsPage';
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
import { AttendanceSettingsPage } from './features/attendance/AttendanceSettingsPage';
import { IncidentsPage } from './features/incidents/IncidentsPage';
import { IncidentAnalyticsPage } from './features/incidents/IncidentAnalyticsPage';
import { HealthPage } from './features/health/HealthPage';
import { HealthAnalyticsPage } from './features/health/HealthAnalyticsPage';
import { ReportCardPage } from './features/reportCards/ReportCardPage';
import { RemarksFormPage } from './features/reportCards/RemarksFormPage';
import { VerifyReportCardPage } from './features/reportCards/VerifyReportCardPage';
import { ParentHomePage } from './features/parentPortal/ParentHomePage';
import { ParentAnnouncementsPage } from './features/parentPortal/ParentAnnouncementsPage';
import { ParentNewslettersPage } from './features/parentPortal/ParentNewslettersPage';
import { MyChildrenPage } from './features/parentPortal/MyChildrenPage';
import { WardProfilePage } from './features/parentPortal/WardProfilePage';
import { ChildReportCardPage } from './features/parentPortal/ChildReportCardPage';
import { ChildBillsPage } from './features/parentPortal/ChildBillsPage';
import { ChildBillingCallbackPage } from './features/parentPortal/ChildBillingCallbackPage';
import { ChildLeviesPage } from './features/parentPortal/ChildLeviesPage';
import { ChildBillingPage } from './features/parentPortal/ChildBillingPage';
import { ChildAttendancePage } from './features/parentPortal/ChildAttendancePage';
import { ChildActivitiesPage } from './features/parentPortal/ChildActivitiesPage';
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
// have — used only for the handful of pages outside the module-permission
// system (Dashboard/My Payslips/Notifications: open to any school role
// regardless of what modules they've been granted). Every other route below
// gates on moduleKey/minLevel instead — see RoleBasedRoute.jsx — so a role's
// actual access (built-in or a school-defined custom role) is read from the
// live User Access matrix rather than a hardcoded array here.
const SCHOOL_ROLES = ['SCHOOL_ADMIN', 'ADMINISTRATOR', 'HEAD_TEACHER', 'TEACHER', 'ACCOUNTANT'];

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/s/:schoolCode" element={<TenantSitePage />} />
      <Route path="/s/:schoolCode/login" element={<LoginPage />} />
      <Route path="/s/:schoolCode/apply" element={<ApplyPage />} />
      <Route path="/onboarding" element={<OnboardingPage />} />
      <Route path="/verify/report-card/:id" element={<VerifyReportCardPage />} />
      <Route path="/verify/applicant/:id" element={<VerifyApplicantPage />} />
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
            <RoleBasedRoute moduleKey="academicSetup" minLevel="MANAGE">
              <AcademicYearsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/classes"
          element={
            <RoleBasedRoute moduleKey="academicSetup" minLevel="MANAGE">
              <ClassesPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/subjects"
          element={
            <RoleBasedRoute moduleKey="subjects" minLevel="MANAGE">
              <SubjectsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/setup/activities"
          element={
            <RoleBasedRoute moduleKey="activities" minLevel="CONTRIBUTE">
              <ActivitiesSetupPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/assessment/activity-ratings"
          element={
            <RoleBasedRoute moduleKey="activities" minLevel="CONTRIBUTE">
              <ActivityRatingPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/assessment/activity-daily-log"
          element={
            <RoleBasedRoute moduleKey="activities" minLevel="CONTRIBUTE">
              <ActivityDailyLogPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/staff"
          element={
            <RoleBasedRoute moduleKey="staff" minLevel="MANAGE">
              <StaffPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/staff/separations"
          element={
            <RoleBasedRoute moduleKey="staff" minLevel="MANAGE">
              <SeparationsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/staff/:staffId"
          element={
            <RoleBasedRoute moduleKey="staff" minLevel="MANAGE">
              <StaffProfilePage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/staff/list-report"
          element={
            <RoleBasedRoute moduleKey="staff" minLevel="MANAGE">
              <StaffListReportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/staff/attrition-report"
          element={
            <RoleBasedRoute moduleKey="staff" minLevel="MANAGE">
              <StaffAttritionReportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/data-import"
          element={
            <RoleBasedRoute moduleKey="dataImport" minLevel="MANAGE">
              <BulkImportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/students/admission"
          element={
            <RoleBasedRoute moduleKey="students" minLevel="MANAGE">
              <AdmissionPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/students/enrollment"
          element={
            <RoleBasedRoute moduleKey="students" minLevel="MANAGE">
              <EnrollmentPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/students/applicants"
          element={
            <RoleBasedRoute moduleKey="students" minLevel="MANAGE">
              <ApplicantsQueuePage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/students/directory"
          element={
            <RoleBasedRoute moduleKey="students">
              <DirectoryPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/students/directory/:studentId"
          element={
            <RoleBasedRoute moduleKey="students">
              <StudentProfilePage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/students/directory/:studentId/history"
          element={
            <RoleBasedRoute moduleKey="students">
              <StudentFullHistoryPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/students/birthdays"
          element={
            <RoleBasedRoute moduleKey="students">
              <UpcomingBirthdaysPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/students/id-cards"
          element={
            <RoleBasedRoute moduleKey="students">
              <IdCardsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/students/yearbook"
          element={
            <RoleBasedRoute moduleKey="students">
              <YearbookPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/students/class-assignment"
          element={
            <RoleBasedRoute moduleKey="students" minLevel="MANAGE">
              <ClassAssignmentPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/students/class-lists"
          element={
            <RoleBasedRoute moduleKey="students">
              <ClassListReportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/students/promotion"
          element={
            <RoleBasedRoute moduleKey="students" minLevel="MANAGE">
              <PromotionPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/students/graduation"
          element={
            <RoleBasedRoute moduleKey="students" minLevel="MANAGE">
              <GraduationPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/students/transfer-withdrawal"
          element={
            <RoleBasedRoute moduleKey="students" minLevel="MANAGE">
              <TransferWithdrawalPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/teacher-assignments"
          element={
            <RoleBasedRoute moduleKey="teacherAssignments" minLevel="MANAGE">
              <TeacherAssignmentsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/timetable-periods"
          element={
            <RoleBasedRoute moduleKey="timetable" minLevel="MANAGE">
              <TimetablePeriodsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/timetable"
          element={
            <RoleBasedRoute moduleKey="timetable" minLevel="CONTRIBUTE">
              <TimetablePage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/transport/vehicles"
          element={
            <RoleBasedRoute moduleKey="transportManagement" minLevel="MANAGE">
              <VehiclesPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/transport/routes"
          element={
            <RoleBasedRoute moduleKey="transportManagement" minLevel="MANAGE">
              <RoutesPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/transport/subscriptions"
          element={
            <RoleBasedRoute moduleKey="transportManagement" minLevel="MANAGE">
              <TransportSubscriptionsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/transport/roster"
          element={
            <RoleBasedRoute moduleKey="transportManagement" minLevel="MANAGE">
              <TransportRosterPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/transport/pickup-records"
          element={
            <RoleBasedRoute moduleKey="transportManagement" minLevel="MANAGE">
              <PickupRecordsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/transport/pickup-report"
          element={
            <RoleBasedRoute moduleKey="transportManagement" minLevel="MANAGE">
              <PickupReportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/transport/dropoff-recording"
          element={
            <RoleBasedRoute moduleKey="transportManagement">
              <DropoffRecordingPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/transport/dropoff-report"
          element={
            <RoleBasedRoute moduleKey="transportManagement" minLevel="MANAGE">
              <DropoffReportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/transport/dropoff-history"
          element={
            <RoleBasedRoute moduleKey="transportManagement" minLevel="MANAGE">
              <DropoffHistoryPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/transport/dropoff-analytics"
          element={
            <RoleBasedRoute moduleKey="transportManagement" minLevel="MANAGE">
              <DropoffAnalyticsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/transport/driver-activity"
          element={
            <RoleBasedRoute moduleKey="transportManagement" minLevel="MANAGE">
              <DriverActivityHistoryPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/transport/billing"
          element={
            <RoleBasedRoute moduleKey="transportManagement" minLevel="MANAGE">
              <TransportBillingPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/transport/payments"
          element={
            <RoleBasedRoute moduleKey="transportManagement" minLevel="MANAGE">
              <TransportPaymentsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/transport/debtors"
          element={
            <RoleBasedRoute moduleKey="transportManagement" minLevel="MANAGE">
              <TransportDebtorsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/transport/statement"
          element={
            <RoleBasedRoute moduleKey="transportManagement" minLevel="MANAGE">
              <TransportStatementPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/gate-log/today"
          element={
            <RoleBasedRoute moduleKey="gateLog" minLevel="VIEW">
              <GateLogWorkingPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/gate-log/daily-report"
          element={
            <RoleBasedRoute moduleKey="gateLog" minLevel="VIEW">
              <GateLogDailyReportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/gate-log/settings"
          element={
            <RoleBasedRoute moduleKey="gateLog" minLevel="MANAGE">
              <GateLogSettingsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/transport/live"
          element={
            <RoleBasedRoute moduleKey="transportManagement" minLevel="MANAGE">
              <LiveFleetPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/staff-duty"
          element={
            <RoleBasedRoute moduleKey="duties" minLevel="MANAGE">
              <StaffDutyPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/fees"
          element={
            <RoleBasedRoute moduleKey="feesSetup" minLevel="MANAGE">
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
            <RoleBasedRoute moduleKey="billing" minLevel="CONTRIBUTE">
              <BillingPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/financials/bills"
          element={
            <RoleBasedRoute moduleKey="billing" minLevel="CONTRIBUTE">
              <ViewBillsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/financials/bill-analytics"
          element={
            <RoleBasedRoute moduleKey="billing" minLevel="CONTRIBUTE">
              <BillAnalyticsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/financials/fee-payments"
          element={
            <RoleBasedRoute moduleKey="billing" minLevel="CONTRIBUTE">
              <FeePaymentsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/financials/payment-analytics"
          element={
            <RoleBasedRoute moduleKey="billing" minLevel="CONTRIBUTE">
              <PaymentAnalyticsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/financials/reports/bills"
          element={
            <RoleBasedRoute moduleKey="billing" minLevel="CONTRIBUTE">
              <BillsReportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/financials/reports/payments"
          element={
            <RoleBasedRoute moduleKey="billing" minLevel="CONTRIBUTE">
              <PaymentsReportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/financials/reports/student-statement"
          element={
            <RoleBasedRoute moduleKey="billing" minLevel="CONTRIBUTE">
              <StudentStatementReportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/financials/reports/debtors"
          element={
            <RoleBasedRoute moduleKey="billing" minLevel="CONTRIBUTE">
              <DebtorsReportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/financials/reports/admission-payments"
          element={
            <RoleBasedRoute moduleKey="students">
              <AdmissionPaymentsReportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/levies"
          element={
            <RoleBasedRoute moduleKey="levies" minLevel="CONTRIBUTE">
              <LeviesPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/levies/collect"
          element={
            <RoleBasedRoute moduleKey="levies" minLevel="CONTRIBUTE">
              <CollectLeviesPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/levies/reports/payments"
          element={
            <RoleBasedRoute moduleKey="levies" minLevel="CONTRIBUTE">
              <LevyPaymentsReportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/levies/:id"
          element={
            <RoleBasedRoute moduleKey="levies" minLevel="CONTRIBUTE">
              <LevyCollectionPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/levies/:id/take-fees"
          element={
            <RoleBasedRoute moduleKey="levies" minLevel="CONTRIBUTE">
              <TakeLevyFeesPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/levies/:id/period-report"
          element={
            <RoleBasedRoute moduleKey="levies" minLevel="CONTRIBUTE">
              <LevyPeriodReportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/expenses"
          element={
            <RoleBasedRoute moduleKey="expenses">
              <ExpenseRequestsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/expenses/analytics"
          element={
            <RoleBasedRoute moduleKey="expenses">
              <ExpenseAnalyticsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/expenses/report"
          element={
            <RoleBasedRoute moduleKey="expenses">
              <ExpenseReportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/inventory"
          element={
            <RoleBasedRoute moduleKey="inventory">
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
            <RoleBasedRoute moduleKey="inventory">
              <InventoryAnalyticsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/inventory/report"
          element={
            <RoleBasedRoute moduleKey="inventory">
              <InventoryReportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/accounting/chart-of-accounts"
          element={
            <RoleBasedRoute moduleKey="accounting">
              <ChartOfAccountsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/accounting/cash-accounts"
          element={
            <RoleBasedRoute moduleKey="accounting">
              <CashAccountsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/accounting/cash-accounts/:id/statement"
          element={
            <RoleBasedRoute moduleKey="accounting">
              <CashAccountStatementPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/accounting/bank-transactions"
          element={
            <RoleBasedRoute moduleKey="accounting">
              <BankTransactionsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/accounting/bank-reconciliation"
          element={
            <RoleBasedRoute moduleKey="accounting">
              <BankReconciliationPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/accounting/bank-reconciliation/:id/report"
          element={
            <RoleBasedRoute moduleKey="accounting">
              <BankReconciliationReportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/accounting/journal-entries"
          element={
            <RoleBasedRoute moduleKey="accounting">
              <JournalEntriesPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/accounting/statements"
          element={
            <RoleBasedRoute moduleKey="accounting">
              <StatementsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/accounting/ap-aging"
          element={
            <RoleBasedRoute moduleKey="accounting">
              <APAgingPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/accounting/reversals-report"
          element={
            <RoleBasedRoute moduleKey="accounting">
              <ReversalsReportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/accounting/petty-cash"
          element={
            <RoleBasedRoute moduleKey="pettyCash">
              <PettyCashPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/accounting/petty-cash/report"
          element={
            <RoleBasedRoute moduleKey="pettyCash">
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
            <RoleBasedRoute moduleKey="payroll">
              <PayrollRunsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/payroll/statutory-remittances"
          element={
            <RoleBasedRoute moduleKey="payroll" minLevel="MANAGE">
              <StatutoryRemittancesPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/payroll/statutory-settings"
          element={
            <RoleBasedRoute moduleKey="payroll">
              <StatutorySettingsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/payroll/analytics"
          element={
            <RoleBasedRoute moduleKey="payroll">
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
          path="/admin/my-leave-requests"
          element={
            <RoleBasedRoute roles={SCHOOL_ROLES}>
              <MyLeaveRequestsPage />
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
            <RoleBasedRoute moduleKey="fixedAssets">
              <FixedAssetsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/budgets"
          element={
            <RoleBasedRoute moduleKey="budgeting">
              <BudgetsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/announcements"
          element={
            <RoleBasedRoute moduleKey="communications" minLevel="MANAGE">
              <AnnouncementsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/newsletters"
          element={
            <RoleBasedRoute moduleKey="communications" minLevel="MANAGE">
              <NewslettersPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/issues"
          element={
            <RoleBasedRoute moduleKey="communications" minLevel="MANAGE">
              <IssuesPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/issues/:id"
          element={
            <RoleBasedRoute moduleKey="communications" minLevel="MANAGE">
              <IssueDetailPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/messaging/compose"
          element={
            <RoleBasedRoute moduleKey="communications" minLevel="MANAGE">
              <ComposePage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/messaging/history"
          element={
            <RoleBasedRoute moduleKey="communications" minLevel="MANAGE">
              <MessageHistoryPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/assessment/classwork"
          element={
            <RoleBasedRoute moduleKey="assessment" minLevel="CONTRIBUTE">
              <ClassworkScoresPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/assessment/projects"
          element={
            <RoleBasedRoute moduleKey="assessment" minLevel="CONTRIBUTE">
              <ProjectScoresPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/assessment/exam-scores"
          element={
            <RoleBasedRoute moduleKey="assessment" minLevel="CONTRIBUTE">
              <ExamScorePage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/assessment/reports/mark-sheet"
          element={
            <RoleBasedRoute moduleKey="assessment" minLevel="CONTRIBUTE">
              <MarkSheetReportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/assessment/analytics"
          element={
            <RoleBasedRoute moduleKey="assessment" minLevel="MANAGE">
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
            <RoleBasedRoute moduleKey="assessment" minLevel="CONTRIBUTE">
              <SubjectTrendPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/attendance/register"
          element={
            <RoleBasedRoute moduleKey="attendance" minLevel="CONTRIBUTE">
              <AttendanceRegisterPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/attendance/report"
          element={
            <RoleBasedRoute moduleKey="attendance" minLevel="CONTRIBUTE">
              <AttendanceReportPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/attendance/analytics"
          element={
            <RoleBasedRoute moduleKey="attendance" minLevel="MANAGE">
              <AttendanceAnalyticsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/attendance/daily-overview"
          element={
            <RoleBasedRoute moduleKey="attendance" minLevel="MANAGE">
              <DailyAttendanceOverviewPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/attendance/settings"
          element={
            <RoleBasedRoute moduleKey="attendance" minLevel="MANAGE">
              <AttendanceSettingsPage />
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
            <RoleBasedRoute moduleKey="incidents" minLevel="CONTRIBUTE">
              <IncidentsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/incidents/analytics"
          element={
            <RoleBasedRoute moduleKey="incidents" minLevel="CONTRIBUTE">
              <IncidentAnalyticsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/health"
          element={
            <RoleBasedRoute moduleKey="health">
              <HealthPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/health/analytics"
          element={
            <RoleBasedRoute moduleKey="health">
              <HealthAnalyticsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/report-cards/generate"
          element={
            <RoleBasedRoute moduleKey="reportCards" minLevel="CONTRIBUTE">
              <ReportCardPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/report-cards/remarks"
          element={
            <RoleBasedRoute moduleKey="reportCards" minLevel="CONTRIBUTE">
              <RemarksFormPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/duty-roster"
          element={
            <RoleBasedRoute moduleKey="duties" minLevel="MANAGE">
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
            <RoleBasedRoute moduleKey="schoolSettings" minLevel="MANAGE">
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
            <RoleBasedRoute moduleKey="academicSetup" minLevel="MANAGE">
              <GradingSettingsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/settings/sibling-discount"
          element={
            <RoleBasedRoute moduleKey="schoolSettings" minLevel="MANAGE">
              <SiblingDiscountSettingsPage />
            </RoleBasedRoute>
          }
        />
        <Route
          path="/admin/settings/payment-details"
          element={
            <RoleBasedRoute moduleKey="schoolSettings" minLevel="MANAGE">
              <PaymentAccountsPage />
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
        <Route path="/parent/announcements" element={<ParentAnnouncementsPage />} />
        <Route path="/parent/newsletters" element={<ParentNewslettersPage />} />
        <Route path="/parent/children" element={<MyChildrenPage />} />
        <Route path="/parent/children/:studentId" element={<WardProfilePage />} />
        <Route path="/parent/children/:studentId/report-card" element={<ChildReportCardPage />} />
        <Route path="/parent/children/:studentId/bills" element={<ChildBillsPage />} />
        <Route path="/parent/billing/callback" element={<ChildBillingCallbackPage />} />
        <Route path="/parent/children/:studentId/levies" element={<ChildLeviesPage />} />
        <Route path="/parent/children/:studentId/financial-statement" element={<ChildBillingPage />} />
        <Route path="/parent/children/:studentId/attendance" element={<ChildAttendancePage />} />
        <Route path="/parent/children/:studentId/activities" element={<ChildActivitiesPage />} />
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
          <RoleBasedRoute moduleKey="driverOperations" minLevel="MANAGE">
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
