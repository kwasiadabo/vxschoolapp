# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

No single primary user — VX School is a whole-staff operating system. School administrators, head teachers, and teachers each run their own slice of daily school operations (fees and compliance, oversight, classroom records) inside the same app. Parents and drivers are lighter-touch portal users: parents check on their own children (report cards, bills, attendance, health, transport, incidents) and message the school; drivers handle pickup/drop-off on their assigned vehicle. A separate VX School operations team (SUPER_ADMIN) runs a platform console across every tenant school, not part of any individual school's staff.

## Product Purpose

VX School digitizes the day-to-day running of Ghanaian pre-tertiary schools (Pre-school through JHS) — academics, finance, HR/payroll, transport, health, and parent communication — inside one system, in place of manual registers, spreadsheets, and paper report cards. Success is a school moving its real daily operations onto the system, not just its records.

## Positioning

"School management, without the spreadsheets." The product's core competitive claim is against paper and Excel-based school administration, not against other school-management software — the alternative it needs to beat is no-software, manual process. Deep Ghana-specific fit (SSNIT/PAYE payroll built in, GHS currency, Paystack payments, local SMS, the Ghanaian Pre-school-through-JHS academic structure) supports that claim by making the digitized version usable out of the box, without a school having to configure or interpret compliance rules itself.

## Operating Context

- **Onboarding**: a school administrator self-registers the school (name, code, contact, admin account, SMS sender ID, email credentials), chooses a subscription tier, and pays via Paystack. A mandatory paid onboarding training (in-person or online, capped at 15 attendees, priced separately from the subscription) is part of getting a school live.
- **Subscription tiers**: trial, Starter, Growth, Enterprise — billed per school (tenant), tracked in the school's own payment history.
- **Day-to-day staff use**: SCHOOL_ADMIN, HEAD_TEACHER, and TEACHER work from an internal admin app covering academics, attendance, assessment, report cards, timetable, finance/accounting/payroll, staff, transport, health, and incidents.
- **Parent/driver use**: PARENT gets a dedicated portal scoped to their own linked children; DRIVER gets a scoped view of their assigned vehicle's trips and pickups.
- **Platform operations**: VX School's own team (SUPER_ADMIN) manages the list of tenant schools, views cross-tenant analytics, and sets the two national statutory numbers every school's payroll depends on (SSNIT contribution rate, PAYE tax bands) — edited once, platform-wide, applying to every school's payroll from that date forward.
- **In-progress constraint**: marketing (landing page) and school self-onboarding currently live inside this same app; that surface is in the process of moving to a standalone site on its own domain (see the `tenantSite` work in progress). Treat that separation as underway, not finished.

## Capabilities and Constraints

- **Academic structure**: academic years → terms → levels (Pre-school through JHS) → classes/subjects, plus timetable and periods.
- **Assessment**: classwork/project/exam scores, report card generation and publishing, Pre-school activity ratings (termly, confirm/locked, feeding report cards) and a separate daily creche activity log (visible to parents day-by-day).
- **Attendance**: per-class daily register, summaries, and cross-class analytics.
- **Finance (school-facing)**: fees, levies, billing/financial statements, accounting, budgeting, payroll (with Ghana SSNIT/PAYE), petty cash, fixed assets, expenses, inventory.
- **Operations**: staff records/duties/appraisals/documents, student records, transport (vehicle trips, live GPS tracking, pickup/drop-off history), health (sick bay visits, medication logs), incidents/disciplinary records.
- **Communication**: parent portal, newsletters, announcements, a parent/school issue-thread, notifications (SMS via Nalo Solutions, email via Gmail SMTP configured per school).
- **Platform/billing**: multi-tenant; per-school subscription tiers via Paystack; mandatory paid onboarding training; a SUPER_ADMIN console for schools, analytics, and statutory settings.
- **Technical**: React/Vite frontend talking to a real Express + Sequelize (SQL Server) REST API; JWT auth; roles are SUPER_ADMIN, SCHOOL_ADMIN, HEAD_TEACHER, TEACHER, PARENT, DRIVER.

## Brand Commitments

- Product name: **VX School**.
- Landing headline: "School management, without the spreadsheets."
- Positioning line: "Built for Ghana's pre-tertiary schools."

## Evidence on Hand

Pre-launch — no live customer schools, testimonials, case studies, or usage numbers exist yet. Future work must not fabricate school counts, quotes, logos, or outcome claims.

## Product Principles

1. Replace paper and spreadsheets, not compete with other software — every workflow should read as strictly less manual work than the paper/Excel process it displaces.
2. One system covers the whole school's operating reality — academics, finance, HR/payroll, transport, health, and parent communication live under one login per role, not a patchwork of point tools.
3. Ghana-specific compliance is built in, not bolted on — GHS currency, SSNIT/PAYE payroll bands, and the Pre-school-through-JHS academic structure are first-class, not localization afterthoughts.
4. Every role gets exactly the slice of the system their job needs — admin, head teacher, teacher, parent, driver, and platform super-admin each see a purpose-built view scoped to their responsibility, never the whole system.
5. Get a paying school from signup to daily use without requiring engineering involvement per tenant — self-serve onboarding plus mandatory hands-on training carries that weight instead.
