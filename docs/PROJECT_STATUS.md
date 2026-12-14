# MedConsults CRM Project Status

This document tracks implementation progress, build phases, operational procedures, technical decisions, and open items for MedConsults CRM.

## 1. Build Phases

| Phase | Scope | Exit Check | Status |
| --- | --- | --- | --- |
| 0 | Repo, git, env, Atlas ready | Both databases visible in Compass | Done |
| 1 | Backend skeleton: config, db, app, health, tests | /health returns ok; test passes | Done |
| 2 | Models and indexes | Models load; indexes created | Done |
| 3 | Auth, roles, email verification, lockout | Auth tests pass | Done |
| 4 | Doctors, patients, leads, appointments, queue | Module tests pass | Done |
| 5 | Notes, tasks, activities, notifications, reports, audit | Tests pass; Postman collection runs | Done (Backend feature-complete except live queue updates and reminders) |
| 6 | Frontend foundation: design tokens, layouts, auth, routing | Login works for all roles; 3D hero scene and QueuePass component live | Done |
| 7 | Screens per role: Patient Journey (Discovery, Profile, Booking, Queue Pass, Patient Portal, Notifications) | All patient journey tests pass; end-to-end booking works | Done |
| 8 | Screens per role: Staff (Reception) Portal (Overview, Leads Kanban, Patient Directory, Patient 360, Appointments & Fast-Track Check-in, Tasks, Reports, Walk-in & Intake Modals) | All staff portal tests pass; intake & desk operations functional | Done |
| 9 | Screens per role: Doctor Portal Complete (Overview, Live Queue, Calendar, Availability & Leave Manager, Tasks, Profile, Patients Directory, Patient Workspace, Consultation Notes & Editor, Notes Center, Approval Gate) | All doctor portal part 1 & part 2 tests pass; parity verified; browser verified | Done |
| 10 | Screens per role: Admin Portal (Overview, Doctor approvals, Appointments, Doctors, Users, Reports, Settings, Audit log) | All admin portal tests pass; STYLE LOCK and staff parity tests pass | Done |
| 11 | Live OPD queue (Socket.io), reminders (cron) | Queue updates without refresh | Done |
| 12 | Cleanup pass, accessibility, SEO, privacy and terms pages | Cleanup list cleared | Done |
| 13 | Deploy and final end-to-end test | Live demo works | Not started |

## 2. How to Run

All commands must be executed from the repository root:

- Start backend development server:
  npm --prefix backend run dev

- Start frontend development server:
  npm --prefix frontend run dev

- Run frontend test suite (Vitest + Testing Library):
  npm --prefix frontend test

- Run frontend TypeScript typecheck:
  npm --prefix frontend run typecheck

- Build frontend production bundle:
  npm --prefix frontend run build

- Run backend test suite (fast in-memory parallel tests):
  npm --prefix backend test

- Run remote MongoDB Atlas smoke test suite (opt-in):
  npm --prefix backend run test:atlas

- Run TypeScript typecheck:
  npm --prefix backend run typecheck

- Synchronize MongoDB indexes:
  npm --prefix backend run db:indexes

- Seed development database with fictional demo accounts:
  npm --prefix backend run db:seed

- Reset and reseed development database (requires --confirm):
  npm --prefix backend run db:seed:reset -- --confirm

## 3. Architecture & Technical Decisions Log

- 2026-11-17: Database Isolation
  Two separate databases on a single MongoDB Atlas cluster: medconsults_crm for development and medconsults_crm_test for automated tests. Test suites connect exclusively to the test database and clean up collections between runs.

- 2026-11-17: Soft Delete Strategy
  Primary data models (User, Doctor, Patient, Lead, Appointment, Note, Task) implement isDeleted and deletedAt flags. Compound indexes pair isDeleted with frequent query attributes to optimize soft-deleted filtering.

- 2026-11-18: Opaque Random Token Architecture
  Refresh tokens, email verification tokens, and password reset tokens are 48-byte cryptographically secure random values (hex-encoded, 96 characters). Only their SHA-256 hash is persisted in the database. Bcrypt is avoided for tokens to prevent input truncation beyond 72 bytes.

- 2026-11-18: Refresh Token Rotation and Reuse Invalidation
  A dedicated RotatedRefreshToken collection tracks rotated refresh token hashes with a 7-day TTL index. If an already-rotated token is submitted to /api/v1/auth/refresh, all active sessions for that user are immediately revoked and an audit log entry is recorded.

- 2026-11-18: Development Email Fallback
  When SMTP settings are omitted in development or test environments, Nodemailer transmission is bypassed and email details (recipient, subject, body, token link) are output directly to the server console.

- 2026-11-18: Removal of JWT_REFRESH_SECRET
  Because refresh tokens are opaque random values rather than JSON Web Tokens, JWT_REFRESH_SECRET is obsolete and was removed from the environment schema, configuration examples, and documentation.

- 2026-11-18: Native Dependency Type Bundling
  Removed redundant @types/bcryptjs and @types/nodemailer packages after verifying that bcryptjs (version 3.0.3) and nodemailer (version 10.6.0) ship native TypeScript type definitions.

- 2026-11-18: Seed Script Safety and Idempotency Guardrails
  The database seed script strictly prohibits running in production or against the automated test database, and requires an explicit --confirm flag to wipe collections during reset. To avoid hardcoded secrets, it reads SEED_DEMO_PASSWORD from environment or generates a random demo password and prints it once. Seeding is idempotent and can run repeatedly without creating duplicates.

- 2026-11-18: Doctor Slot Computation in Asia/Kolkata
  Slot computation operates strictly within the Asia/Kolkata timezone (UTC+05:30) while persisting UTC timestamps. Free slots are derived from weekly availability minus blocked dates, minus active appointments (booked, checked_in, in_consultation, completed), minus times that have already elapsed today.

- 2026-11-18: Doctor Confidentiality and Patient Ownership Isolation
  A doctor may only read patient details and timeline if that doctor has an active or historical appointment with the patient; access attempts by other doctors return 404 NOT_FOUND rather than 403 to prevent record existence enumeration. Clinical notes and diagnoses are excluded from administrative and staff views.

- 2026-11-19: Comprehensive Test Coverage Gap Closure
  Audited all 39 implemented endpoints against Section 7 of DEVELOPMENT_GUIDE.md across success, 400 (validation), 401 (unauthorized), 403 (forbidden), 404 (not found), 409 (conflict), and 429 (rate limiting). Added automated integration tests covering doctor registration, immediate access token invalidation for blocked users, full validation error coverage, strict unauthenticated access rejections, role violations, resource non-existence, and seed script execution idempotency.

- 2026-11-19: Appointment Codes & Walk-in Slot Isolation
  Added `appointmentCode` as a unique, random 8-character Base32 identifier (format: `APT-XXXXXXXX`) suitable for QR codes without carrying personal data. Walk-in appointments (`isWalkIn: true`) are isolated from regular calendar slots via a partial unique index on `(doctorId, start)` filtered to `{ status: { $in: ACTIVE_APPOINTMENT_STATUSES }, isWalkIn: false }`, ensuring walk-ins never collide with or consume bookable slots.

- 2026-11-19: Atomic Daily Queue Counters
  Atomic daily token numbers per doctor per day are issued via `Counter.findOneAndUpdate({ key: "token:<doctorId>:<queueDate>" }, { $inc: { value: 1 } }, { upsert: true, new: true })` with a 30-day TTL index. Token numbers are strictly increasing per doctor and day; gaps resulting from aborted bookings are accepted and tokens are never reused.

- 2026-11-19: Privacy-Preserving Reason Filtering
  Appointment `reason` is visible only to the patient, treating doctor, and reception staff, and is omitted from all administrative responses. Clinic reception queue and list views return only reception-essential fields (`name`, `phone`, `token`, `status`, `time`, `doctor`).

- 2026-11-19: OPD Queue Wait Time Estimation Algorithm
  Estimated wait time per waiting patient in `/api/v1/queue/today` is dynamically computed as `(number of patients ahead + inConsultation.length) * averageConsultationMinutes`. If completed consultations exist today, their average actual duration is used; otherwise, the calculation falls back to the doctor's configured `slotMinutes`.

- 2026-11-20: Fast Isolated In-Memory Test Architecture
  Integrated `mongodb-memory-server` (MongoDB binary 8.0 matching the major version of the Atlas cluster) for parallel test worker isolation (`medconsults_test_worker_<workerId>`). Model indexes (including partial unique and TTL indexes) are synced and verified before test execution, failing immediately if an expected index is missing or malformed. Added opt-in `npm run test:atlas` script to execute remote smoke tests against `MONGODB_URI_TEST` with safety refusal against `MONGODB_URI`. Test suite runtime dropped from 221.86s to ~27s while maintaining 100% test coverage and isolation.

- 2026-11-20: Dynamic Clinic Settings and In-Memory Caching (60s TTL)
  A singleton Settings document stores clinic details, cancellationWindowHours (default 2, range 0-48), and maxBookingDaysAhead (default 30, range 1-90). Appointment scheduling, rescheduling, cancellation, and slot generation read these values with a 60-second in-memory cache to prevent repetitive database lookups, falling back to defaults if no document exists.

- 2026-11-20: Consultation Note Visibility Hierarchy and Immutable Finalisation
  Enforced a three-tier confidentiality hierarchy: `clinical` (strictly author doctor; returns 404 for patient, other doctors, staff, admin), `shared` (author doctor and shared patient once finalised; returns 404 while draft), and `internal` (doctors with patient appointment access, staff, admin). Doctors can only author notes for patients they have appointments with. Draft notes are mutable by the author; finalising locks the note permanently. Subsequent corrections require a new note referencing the original via `amends`. Reads, creates, finalises, and deletes of clinical and shared notes produce audit log records; shared and finalised notes create activity entries with note text stripped for privacy.

- 2026-11-23: Doctor Portal Phase 2: Patients Directory, Patient Workspace & Consultation Notes
  Completed the clinician consultation and records suite under `/doctor`:
  1. Backend `author=me` query parameter on `GET /api/v1/notes` allowing doctors to filter their authored notes across patients by status, visibility, patient, and date range. Non-doctors requesting `author=me` receive 403 FORBIDDEN. Requests returning clinical or shared notes record exactly one audit log entry with the sensitive note count, omitting body text.
  2. Doctor Patients Directory (`/doctor/patients`): Displays assigned patients with debounce search, age and gender calculation from DOB, visit counts, last visit, next appointment, desktop table and mobile card layout, and pagination.
  3. Doctor Patient Workspace (`/doctor/patients/:id`): Patient demographic dossier with 3 tabs: Overview (next appointment card, appointment history with this doctor, and open tasks), Consultation Notes (chronological notes timeline with draft chips, locked finalised notes, correction addenda, and editor drawer trigger), and Tasks (scoped patient tasks with optimistic complete/reopen mutations). Access to patients not under the doctor's care strictly returns 404 with a friendly clinical not-found page.
  4. Consultation Notes Editor (`DoctorNotesEditor.tsx`): Strict plain text editor (never rendered as HTML, preventing XSS), 5000 character limit with live counter, 5 heading template buttons (`Complaint`, `Findings`, `Diagnosis`, `Plan`, `Follow-up`), visibility selector with explicit labels and helper text ("Private to me", "Shared with patient", "Internal: doctors and clinic staff"), draft status chip, manual save draft, 5-second inactivity autosave, beforeunload unsaved changes protection, ConfirmModal for permanent finalisation lock and draft deletion, correction addenda linked via `amends` with bidirectional navigation, and 1-click self-assigned follow-up task creation.
  5. Doctor Notes Center (`/doctor/notes`): Filterable view of all authored consultation notes across patients.
  6. Verified complete privacy boundaries: Clinical notes are completely blocked from patient and staff views; finalised shared notes appear in patient portal; staff views contain zero clinical/shared note text; foreign patient IDs return 404. All responsive screenshots captured at 1440px and 390px.

- 2026-11-23: Doctor Portal Phase 1 & Clinical Prestige Style Lock
  Implemented the doctor portal under `/doctor` matching the staff portal design system with 100% token, font, spacing, and component parity:
  1. PortalLayout glass sidebar configured with Doctor workspace (Overview, Calendar, Availability, Tasks), People (Patients, Notes), Notifications, and compact "My status" glass card collapsed to two rows by default with online toggle and heartbeat.
  2. DoctorApprovalGate providing a status screen when approvalStatus is pending or blocked, restricting all doctor pages except Profile and Sign out.
  3. DoctorOverviewPage with today's KPI metrics, live OPD queue with single-consultation state machine enforcement (disabling Call In when consultation in progress, 409 handling, no-show slot start time guard), visibility-aware 15s polling, and tabbed personal statistics (7d, 30d, 90d).
  4. DoctorCalendarPage supporting Week, Day, Month, and Agenda views with availability shading, blocked dates, and appointment detail Drawer.
  5. DoctorAvailabilityPage featuring recurring weekly session intervals, slot duration selector (10, 15, 20, 30 min), planned leave manager, slot preview generator, client overlap validator, and unsaved changes protection.
  6. DoctorTasksPage and DoctorProfilePage supporting personal follow-up workflows and profile credential management.
  7. Automated test suite in `doctorPortal.test.tsx` verifying approval gate, queue ordering, 409 conflict, no-show timing, heartbeat, calendar views, availability validation, profile edits, route guards, patient 404 isolation, zero raw enums, zero banned phrases, and a Style Lock Scanner.

- 2026-11-20: Task Scoping, Asia/Kolkata Midnight Boundary, and Self-Assignment Enforcement
  Tasks support tabs (`today`, `upcoming`, `overdue`, `completed`) computed against the start of today in Asia/Kolkata (`YYYY-MM-DDT00:00:00+05:30`). Overdue tasks are open tasks with `dueDate` prior to today's start. Doctors may only assign tasks to themselves for their own patients, whereas staff and admin may assign tasks to any staff, admin, or doctor. Completing and reopening tasks write activity entries on associated patients or leads.

- 2026-11-20: Asynchronous Resilient Notification Dispatch
  Introduced a decoupled notification service `notify(userId, type, title, message, link)` hooked into appointment booking, rescheduling, cancellation, doctor approval/blocking, task assignments, and public enquiries. All errors are caught and logged without disrupting primary caller transactions.

- 2026-11-20: Aggregated Performance Reports and CSV Formula Injection Neutralisation
  Implemented MongoDB aggregation pipelines for summary metrics (with percentage changes over previous period of identical length), leads-by-source, funnel stages, leads over time, doctor workload, no-shows, and staff activities across a maximum range of 366 days in Asia/Kolkata. CSV export streams data while sanitizing formula injection risks by prefixing cells starting with `=`, `+`, `-`, or `@` with `'`, and records audit entries for every export.

- 2026-11-20: Doctor Assigned Patients Endpoint
  Implemented `GET /api/v1/doctors/me/patients` for doctors to retrieve patients who have appointments with them, populated with `visitCount`, `lastVisitDate`, `nextAppointmentDate`, `q` search, and pagination, while strictly excluding clinical notes.

- 2026-11-20: Shared Path & Query Validation Framework
  Centralized ObjectId validation (`/^[0-9a-fA-F]{24}$/`) and query parameter schemas (`page`, `limit`, dates, enums) through one shared validator in `middleware/validate.ts`. Added global `:id` route parameter validation and Mongoose `CastError` handler in `middleware/errorHandler.ts` ensuring all routes (`users`, `patients`, `leads`, `appointments`, `tasks`, `notes`, `notifications`, `doctors`, `reports`) return consistent `400 VALIDATION_ERROR` with structured `{ fields }`.

- 2026-11-20: Password Hashing Alignment (bcryptjs cost 12)
  Aligned technical specifications (`docs/PROJECT_SPEC.md`, `docs/API.md`, `docs/DEVELOPMENT_GUIDE.md`) with the codebase's use of `bcryptjs` (version ^3.0.3) with cost factor 12, resolving discrepancies with earlier reports.

- 2026-11-20: Universal 429 Rate Limiting Verification
  Equipped all rate limiters (`appointmentCreationLimiter`, `sensitiveLimiter`, `authLimiter`, `publicEnquiryLimiter`, `doctorPublicLimiter`, `apiLimiter`) with dynamic testable thresholds and added automated test coverage for 429 violations across all sensitive routes (`POST /appointments`, `POST /auth/forgot-password`, `POST /auth/reset-password`, `POST /auth/resend-verification`, `POST /auth/login`, `POST /public/enquiries`).

- 2026-11-20: Frontend Foundation, Clinical Prestige Design Tokens & Auth System (Phase 6)
  Constructed modern React 19 frontend in `frontend/` powered by Vite, Tailwind CSS v4, and strict TypeScript. Mapped design system tokens (Deep Obsidian Navy `#0B1F3A`, Clinical Teal `#0E7C86`, action gradient `#0050FF` to `#00D6FF`, typography with Plus Jakarta Sans, Inter, and Newsreader, offline Material Symbols). Built 19 accessible UI components in `src/components/ui/` with zero hardcoded hex values. Implemented strictly in-memory access token storage (`src/auth/tokenStore.ts`), Axios single-flight refresh interceptor on 401 `TOKEN_EXPIRED` with request queueing and loop prevention, session restoration via HttpOnly refresh cookie (`POST /auth/refresh`), and role-based routing guards (`RequireAuth`, `RequireRole`). Built all authentication views (SignIn, SignUp with password strength, CheckEmail with 60s cooldown, VerifyEmail with URL token stripping, ForgotPassword, ResetPassword) with 27 automated tests passing in Vitest and 0 npm audit vulnerabilities.

- 2026-11-20: Public Landing Experience, WCAG AA Navigation & Role Entry Points
  Reconstructed the public marketing experience inspired by `docs/design-reference/medconsults_modern_healthcare_appointment_platform/code.html` using the Clinical Prestige design tokens without copying static HTML. Implemented a sticky, WCAG AA compliant navigation header with role-aware avatar dropdown and mobile drawer. Built a patient-focused hero (no CRM mentions, exact required copy, master specialty search, inline SVG/CSS digital queue pass visual), 4-card honest trust strip without unbuilt compliance claims, dynamic available doctors matrix with skeleton and error recovery, 8 core specialties, 4-step workflow, and live clinic settings integration. Introduced dedicated role entry gateways (`/sign-in`, `/team/sign-in`, `/join-as-doctor` with pending approval workflow, `/set-password`, `/privacy`, `/terms`). Equipped the backend with an isolated, rate-limited `POST /api/v1/auth/demo-login` endpoint governed by `DEMO_MODE` and surfaced via a one-click `DemoMenu` component.

- 2026-11-21: Landing Page Visual Polish & Local Healthcare Photography
  Upgraded the public landing experience on the `experiment/theme-update` branch:
  - Aligned all sections with the warm mint-teal clinical palette (`#F4FBF9`, `#0F292B`, `#0D3B3E`, `#3FA396`).
  - Implemented viewport-triggered sequential step reveal animation in "How MedConsults Works" with custom SVG S-curve wave connectors between cards, governed by `ENABLE_STEP_ANIMATION` toggle.
  - Added bespoke, high-key medical consultation photography for all 8 medical specialties (`frontend/public/specialties/`), eliminating external CDN dependencies and hotlink blocking.
  - Integrated stylized circular medical photographic graphics into the upper-right corner of each step card (`frontend/public/steps/`), replacing legacy line icons with real clinical photography.

- 2026-11-21: Layered 3D Hero Scene, QueuePass & Check-In by Code
  Rebuilt home page hero as a layered depth scene featuring mouse-driven 3D parallax without external animation libraries (utilizing LERP smoothing, requestAnimationFrame, perspective 1000px, tilt <= 6 deg, translation <= 8px, and opposite glow offset). Added accessibility fallbacks that disable motion when `prefers-reduced-motion: reduce` is active and fallback to gentle idle float on touch devices. Implemented modular `QueuePass` component supporting live and sample variants with client-side inline SVG QR generation from `appointmentCode` via `qrcode`. Added backend appointment check-in by code endpoints (`GET /api/v1/appointments/by-code/:code` and `POST /api/v1/appointments/check-in-by-code`) restricted to staff and admin with 30 req/min rate limiting, audit logging, and activity tracking. Optimized source imagery to WebP via sharp with all metadata stripped and budget constraints verified.

- 2026-11-21: Hero Proportions Calibration & Compact Queue Pass
  Re-proportioned the home hero layered scene so the doctors photograph stands as the prominent centerpiece visual (660px wide on desktop, ~95-100% of column, bottom-aligned) and calibrated the queue pass into a small floating card (224px wide, ~33.9% of photo width, area < 10% of photo area, top edge strictly in the bottom 32% of the photo, zero face or shoulder occlusion). Added `compact` variant to `QueuePass` rendering minimal essentials ("Sample pass" label, "Token #04", "~12 min wait", inline SVG QR and code) with all typography >= 12px. Scaled 3D parallax transforms (photo tilt <= 5 deg, photo shift <= 8px, pass shift <= 14px with max 2 deg rotation and 0 deg at rest, glow shift <= 10px). Centralized hero sizing and motion controls in CSS variables for rapid tuning. Added comprehensive automated tests for the compact queue pass variant and verified layout constraints across 1440px, 1024px, 768px, and 390px viewports.

- 2026-11-21: Hero Layout Streamline: Queue Pass Repositioning to Left Column
  Removed "Find a doctor" and "Create patient account" buttons from the hero section and placed the compact QueuePass component directly in their position beneath the master search bar. This provides an immediate digital queue pass demonstration alongside the clinic value proposition while leaving the 3D parallax doctors scene in the right column completely unobstructed.

- 2026-11-21: Hero Scene Minimalist Polish: Borderless Clean Cutout with Seamless Glow Blend
  Removed artificial card outlines, borders, and cluttering badges around the doctors photo per user feedback. The clinicians transparent cutout now stands cleanly on an ambient radial mint glow with a gentle linear-gradient alpha mask dissolving the bottom edge into the hero background with zero hard borders or straight lines.

- 2026-11-23: Staff Portal Refinements (Appointments, Leads, Tasks, Patients)
  Refined all 4 primary staff portal pages adhering strictly to design system, state machine, and data consistency standards:
  - **Appointments (`/staff/appointments`)**: Compact 56px rows, formatted time ("9:00 AM") via shared formatter, patient code and phone as secondary text. State machine row actions: booked rows have primary "Check In" and secondary Reschedule, Cancel, Mark no-show (only visible when slot start time has passed), and Pass. Checked-in rows have secondary Cancel, Mark no-show, and Pass. Completed, cancelled, and no-show rows offer Pass only. Added "Not arrived" hint on past booked slots. Cancelled and no-show rows are sorted after active appointments and visually muted.
  - **Leads Kanban (`/staff/leads`)**: Fixed 7-column pipeline in strict system order (`New`, `Contacted`, `Consultation booked`, `Consulted`, `Follow-up`, `Closed`, `Lost`), including empty columns displaying "No leads" and accepting drops. Removed stage reordering handles, X delete buttons, and custom stage modal. The top chip row serves as a summary of counts per stage that scrolls smoothly to the target column or filters the list view. Cards support HTML5 drag & drop and Move menu to/from all 7 stages including `New`.
  - **Tasks (`/staff/tasks`)**: Tabs show live counts ("Today 1", "Upcoming 0", "Overdue 0", "Completed 0"). Rows show title, description truncated with tooltip (`title`), linked patient/lead as a link, due date as "Mon 23 Nov", priority chip (`StatusChip`), and assignee avatar. Edit and Delete actions moved to `RowActions` with `ConfirmModal` for deletion. Completed rows are visually muted.
  - **Patients (`/staff/patients`)**: Compact 56px rows (`h-14 py-2.5 px-4`) and sentence-case "Active" chip rendered through `StatusChip`.
  - **Overview (`/staff`)**: "Appointments Today" stat card and schedule heading badge reflect active scheduled consultations (excluding cancelled/no-show). Cancelled and no-show appointments are sorted to the bottom of the Today's Appointments table and visually muted. Task tab and query invalidations synchronized across portals.
  - **Automated Tests**: Added comprehensive test suite in `staffPagesRefined.test.tsx` verifying no-show visibility around start time, state machine row action sets, cancelled appointments sorting and muting, all 7 lead columns in order, empty New column drop handling, task tab counts, due date formatting, and patient status chip.

- 2026-11-23: Front-Desk Reception Polish: Walk-In Available Slot Sync, Cancellation Cache Invalidation, and Tasks Count Calibration
  - Walk-in slot timing sync: Extended `walkInAppointmentSchema` and `createWalkIn()` service with optional `start` parameter. In `WalkInModal.tsx`, dynamically fetches today's free consultation slots from `GET /doctors/:id/slots?date=today`, enabling reception staff to choose between an immediate walk-in token or picking a specific available consultation slot for today.
  - Walk-in cancellation sync: Added `['appointments-today']` query invalidation across all appointment mutations in `StaffAppointmentsPage.tsx` and `StaffOverviewPage.tsx`, ensuring cancelled walk-ins immediately clear from "WALK-INS WAITING" and "Today's Appointments" stat counts.
  - Task count sync: Corrected task status filter on `StaffOverviewPage.tsx` to `status !== 'completed'` (accounting for active MongoDB tasks having `status: 'open'`), synchronizing the "My Tasks Today" badge, "Tasks Due Today" stat card, and sidebar counter.
  - Portal back button: Replaced bordered button styling with a clean, borderless arrow icon in `PortalLayout.tsx`.

- 2026-11-21: Full-Height Hero Visual Cover, Green Glass Bubbles & Enhanced 3D Parallax Tilt
  Addressed visual feedback on the hero section on branch `experiment/theme-update`:
  - **Full Section Cover**: Calibrated desktop hero section padding (`lg:pb-0`) and right column alignment (`self-stretch items-end`) so the clinician visual covers the full section height (up to 700px) and anchors seamlessly to the bottom wave curve.
  - **Eliminated Horizontal Mask Line**: Removed the premature 80% opacity mask and tight glow boundary that intersected across the clinicians' chest and scrubs; clinicians are now 100% crisp and fully opaque with a subtle bottom 8% blend.
  - **3D Green Glass Bubbles**: Introduced 4 multi-layered floating frosted mint glass spheres (`backdrop-blur-md`, specular highlight crescents, translucent teal/emerald gradients, soft glowing borders) placed decoratively around the scene.
  - **Enhanced 3D Parallax Tilt**: Upgraded the 3D perspective to 1200px with bottom-anchored rotation (`transformOrigin: 'center bottom'`) and increased tilt response (up to 8 deg rotateX/rotateY, translate3d up to 14px on the photo, and up to 45px translateZ depth differential with counter-tilt on the floating glass bubbles). Ensured pointer tracking activates reliably on all pointing devices with idle breathing float when resting.
  - **Verification**: Verified 100% test pass rate across all 114 backend tests and 55 frontend tests, 0 typecheck errors, 0 npm audit vulnerabilities, and updated responsive screenshot records.

- 2026-11-21: Centered Hero Visual, Seamless Background Dissolve & Stuck Animation Fix
  - **Centered & Space-Filling Composition**: Centered the clinician visual vertically and horizontally (`items-center justify-center`) in the hero showcase column, expanded visual dimensions (`--hero-photo-w: 920px`, `--hero-photo-max-h: 740px`), eliminating the empty dead space above their heads and balancing the hero.
  - **Removed Hover Green Line & Hard Border**: Repositioned the ambient glow to the upper body so no green aura shines through the waistline fade. Removed the 1px teal bottom border and replaced the SVG wave with an organic fade into the `#F4FBF9` trust strip. Limited `rotateX` to `2deg` (with prominent `7deg` `rotateY`) so the bottom waistline never lifts up in 3D space.
  - **Stuck Motion Resolution**: Added window-level pointer boundary tracking and scroll event listeners in `useParallaxHero`. When the cursor leaves above into the navbar or below into subsequent sections, or on scroll, target coordinates smoothly decay back to zero via LERP instead of freezing or clamping in mid-tilt.
  - **Verification**: Verified 100% test pass rate across all 114 backend tests and 55 frontend tests, 0 typecheck errors, and 0 npm audit vulnerabilities.

- 2026-11-21: Compact Trust Strip Cards with Bespoke Healthcare Photography
  - Re-architected the 4-point trust strip cards inspired by user-shared design reference (`media_1795277846942_ac711375.jpg`):
    - Converted cards into compact media cards with top photographic banners (`aspect-[16/10] sm:aspect-[16/9]`, `rounded-t-2xl`, smooth hover zoom).
    - Generated 4 high-key, photorealistic medical photos in `frontend/public/trust/`: `pay-at-clinic.jpg` (consultation desk with invoice, stethoscope, and calculator), `slot-locking.jpg` (smartphone displaying confirmed token pass in clinic lobby), `queue-pass.jpg` (modern hospital OPD lounge with digital queue screen), and `in-clinic-care.jpg` (in-person clinical consultation with doctor and patient).
    - Tightened card body spacing (`p-4`, compact headline and text) and section padding (`py-12`, `gap-4 sm:gap-5`) for a clean, cohesive visual presence.
  - **Clean Photographic Headers (Removed Floating Icons)**:
    - Removed floating frosted icon/emoji chips (`price_check`, `event_available`, `confirmation_number`, `stethoscope`) from all 4 cards per user request.
    - Preserved required exact headings (`Pay at the clinic`, `Slot locking`, `Digital OPD queue pass`, `In-clinic care only`) and avoided banned phase 8 phrases.
    - Resulting cards present clean, uninterrupted medical photography with smooth hover zoom.
  - **Verification**: Verified 100% pass rate across all 239 backend tests and 55 frontend tests, 0 typecheck errors, and 0 npm audit vulnerabilities.


- 2026-11-21: Complete Patient Journey Implementation (Discovery, Profile, Booking, Queue Pass, Patient Portal, Notifications)
  Implemented the entire patient journey end to end in the frontend strictly adhering to design tokens, project specification, and API contracts:
  - **Doctor Discovery (`/doctors`)**: Debounced search (300ms), 8 clinical specialty chips, "Available today" toggle, URL query parameter synchronization, doctor cards with initials avatars, loading skeletons, empty state with "Clear filters", and retryable error state.
  - **Doctor Profile & Slot Booking (`/doctors/:id`)**: Comprehensive clinician dossier, qualifications, languages, fee, room, sticky booking panel, 14-day date strip + 30-day date picker, morning/afternoon/evening grouped slots, 120-character reason with counter, conflict (409) handling that preserves patient reason while reloading slots, auth redirect and state restoration, non-patient role block message, and unverified email alert with resend.
  - **Booking Confirmed (`/appointments/:id/confirmed`)**: Live digital `QueuePass` with client-side inline SVG QR code, appointment details, "Pay at clinic" badge, "Estimated wait is shown on the day" notice, browser calendar `.ics` export, `@media print` print stylesheet, and strict ownership 404 guard.
  - **Patient Portal (`/patient`)**: Built within `PortalLayout` featuring personalized greeting, next appointment card with live pass, upcoming appointments list, recent consultations with finalised shared clinical notes, demographic profile summary from `GET /patients/me`, unverified email alert, and tailored loading/empty states.
  - **Appointments Management (`/patient/appointments`)**: Tabs (Upcoming, Past, Cancelled), cancel modal with 2-hour window rule enforcement, reschedule modal reusing the slot selector, and links to passes.
  - **Digital OPD Passes (`/patient/opd-passes` & `/patient/passes`)**: Dedicated view of upcoming appointments with full digital queue pass cards.
  - **Shared Consultation Notes (`/patient/notes`)**: Read-only view of patient's finalised shared notes (`GET /notes/mine`).
  - **Patient Profile (`/patient/profile`)**: Inline edit for name and phone (`PATCH /users/me`), email verification status with resend button, and demographic overview card.
  - **Notifications System**: Reusable `NotificationBell` in `PortalLayout` top bar with unread count badge, dropdown with mark single/all as read, 60s background polling automatically paused when document is hidden (`visibilitychange`), and a dedicated `/notifications` management center.
  - **Verification**: Verified 100% test pass rate across all 69 frontend tests and 239 backend tests, 0 TypeScript type errors across frontend and backend, clean Vite production build, 0 vulnerabilities in both audits, and browser-verified with responsive screenshots at 1440px, 768px, and 390px.

- 2026-11-22: Complete Staff (Reception) Portal Implementation
  Implemented the complete reception and front-desk portal under `/staff` adhering strictly to design tokens, project specification, and API contracts:
  - **Reception Overview (`/staff`)**: 4 KPI stat cards (leads today, appointments today, walk-ins waiting, follow-ups due), live appointments roster with status chips and check-in trigger, "My tasks today" checklist with optimistic toggle, online clinicians monitor, recent leads strip with source tags, and visibility-aware 30-second background polling.
  - **Leads Pipeline (`/staff/leads`)**: 7-stage Kanban board (`new`, `contacted`, `consultation_booked`, `consulted`, `follow_up`, `closed`, `lost`), HTML5 drag-and-drop and touch/keyboard "Move to" menu on each card, optimistic stage updates with automatic rollback, lost reason requirement modal, board/list toggle with search, source filters and pagination, new lead intake modal with consent-only WhatsApp updates checkbox, and lead detail drawer with 1-click patient conversion handling 409 conflicts.
  - **Patient Directory & Patient 360 (`/staff/patients` & `/staff/patients/:id`)**: Searchable patient table with status filter and registration modal. Patient 360 dossier card with quick action buttons ("Book Appointment", "Add Note", "Add Task", "Edit Details") and 5 tabs (Overview, Appointments, Internal Notes, Tasks, Activity). Doctor clinical notes and diagnoses are strictly excluded and never rendered in staff views.
  - **Appointments Schedule & Fast-Track Check-In (`/staff/appointments`)**: Schedule with date navigation, status and doctor filters, search, state machine row actions, and barcode scanner check-in station (`GET /appointments/by-code/:code` -> verification card -> `POST /appointments/check-in-by-code`).
  - **Staff Tasks & Follow-ups (`/staff/tasks`)**: Filterable task tabs (Today, Upcoming, Overdue, Completed) with optimistic completion and priority badging.
  - **Clinic Performance Reports (`/staff/reports`)**: Summary metrics with previous period percentage comparison, leads by source bar chart with accessible tabular alternative, pipeline funnel step chart, and date range picker with 366-day limit enforcement.
  - **Quick Intake Modals**: Reusable `WalkInModal` with patient lookup/registration, doctor selection, and printable token slip, and `NewLeadModal` with consent-only WhatsApp updates checkbox.
  - **Verification**: Verified 100% test pass rate across all 78 frontend tests (including 9 comprehensive integration tests in `staffPortal.test.tsx`) and 239 backend tests, 0 TypeScript typecheck errors across frontend and backend, clean Vite production build, and 0 vulnerabilities in both audits.

- 2026-11-22: Stable Sliding Sessions, Multi-Tab Coordination & Refresh Race Handling
  Resolved unexpected user sign-outs and implemented 30-day sliding sessions with race resiliency:
  - **Backend Sliding Expiry & LRU Eviction**: Each successful token refresh renews the HttpOnly cookie for `REFRESH_TOKEN_DAYS` (default 30 days, validated in `env.ts`). Raised active sessions cap from 5 to 10 with automatic Least Recently Used (LRU) eviction on the 11th session.
  - **Benign Race Grace Window (`REFRESH_GRACE_SECONDS`, default 15s)**: In-flight duplicate refreshes presenting the immediately previous rotated token within 15 seconds return a fresh access token without revoking active sessions or setting duplicate cookies, safely absorbing StrictMode double invocations, rapid reloads, and multi-tab races. Reuse outside the grace window strictly revokes all sessions. Controller restricts cookie clearing exclusively to `REFRESH_TOKEN_INVALID`.
  - **Frontend Single-Flight & Cross-Tab Web Locks Coordination**: Implemented `authRefresh.ts` providing module-level single-flight promise sharing, Web Locks API coordination with BroadcastChannel synchronization across tabs, proactive refresh scheduling 60 seconds before access token expiration, and tab focus/visibility change refresh triggers.
  - **Network Resilience & Zero Idle Logouts**: Local sessions are terminated only on 401 with `REFRESH_TOKEN_INVALID` after a retry; network disconnects and 5xx errors preserve in-memory sessions and display a reconnecting status banner. Removed all idle auto-logout logic.
  - **Verification**: Verified 100% test pass rate across 241 backend tests and 82 frontend tests, 0 typecheck errors, clean Vite production build, and 0 vulnerabilities in both audits.

- 2026-11-22: Reports Page Crash Fix & Route-Level Error Boundary
  Diagnosed and resolved the crash on `/staff/reports` and fortified the portal layout:
  - **Root Cause Resolution**: The backend `/api/v1/reports/funnel` endpoint returned `{ total, stages: [...] }`, whereas `StaffReportsPage.tsx` accessed `funnelData.funnel.length`, triggering an unhandled `TypeError: Cannot read properties of undefined (reading 'length')`. Updated `reports.service.ts` to return both `stages` and `funnel: stages` for backwards compatibility along with `conversionRate` on each stage, and updated frontend to defensively extract `funnelData?.stages || funnelData?.funnel || []`. Added missing `change.convertedLeads` calculation in backend summary service and made percentage formatting in `StatCard` conditional.
  - **Route-Level Error Boundary in PortalLayout**: Introduced `RouteErrorBoundary` wrapping `<Outlet />` with automatic route-change error reset via `locationKey`. In the event of a page crash, it catches the error and displays a clinical prestige retry panel inside the main content viewport while keeping the sidebar navigation, top bar, and notification bell fully interactive and functional. Adheres to privacy standards: never renders raw error messages or user details, logging solely the sanitized error name and pathname.
  - **Robust Reports Page Resilience**: Added loading skeletons for all 5 KPI cards and both charts, dedicated `EmptyState` when queries return zero counts for a period, retryable query error banner with "Try Again" trigger, quick presets (7, 30, and 90 days), strict 366-day maximum date span enforcement, inverted range validation, and accessible HTML table alternatives beneath both charts.
  - **Verification**: Verified 100% test pass rate across 241 backend tests and 87 frontend tests (including new suite in `StaffReportsPage.test.tsx`), 0 TypeScript type errors, 0 npm audit vulnerabilities, clean Vite build, and browser verification capturing crash, normal, empty, and error state snapshots in `docs/screenshots/`.

- 2026-11-22: Glass Sidebar & Portal Shell Revamp
  Redesigned the shared `PortalLayout` shell and staff navigation according to clinical prestige design tokens:
  - **Accessible Brand & Logo**: Monogram and title link directly to `/` with accessible name `"MedConsults home"`, keyboard focusability, and visible focus rings (`focus-visible:ring-2 focus-visible:ring-secondary`).
  - **Glass Sidebar Tactility & Collapsible Rail**: 264px desktop width collapsible to a 72px icon rail with icon tooltips, with UI collapse preference persisted in `localStorage`. Implemented calibrated glass treatment: semi-transparent deep teal token (`--color-primary: #0D3B3E`) with 16px backdrop blur, 1px soft border, inner specular highlight, and solid fallback for browsers without backdrop-filter.
  - **Structured Staff Navigation Hierarchy**: Organized into labeled sections (`WORKSPACE`, `PEOPLE`, `INBOX`), flexible spacer, live "Clinic Now" glass card with API-driven metrics (doctors online, patients waiting, tasks due today linking to respective views), and bottom-pinned Reports above the user profile card with a clear Sign out button.
  - **Calm Minimal Top Bar**: Stripped duplicate notification bells, user chips, and sign-out controls from the top bar. Features page title on the left and `"Bandra West Clinic"` on the right with no artificial "Live" text. Slide-out drawer on `< 1024px` viewports preserves the full section structure.
  - **Spacing Tokens**: Content padding standardized to 24px (`p-6`, 32px on `>= 1280px` via `xl:p-8`), 24px section gap (`gap-6`), and 20px card padding on an 8px modular scale.
  - **Verification**: Verified 100% test pass rate across 95 frontend tests (including new 8-test suite in `PortalLayout.test.tsx`) and 241 backend tests, 0 typecheck errors, 0 npm audit vulnerabilities, clean Vite build, and captured 8 responsive screenshots across 1440px, 1024px, 768px, and 390px in `docs/screenshots/`.

- 2026-11-22: Focused Staff Overview & Data Alignment
  Refocused the staff Overview page (`/staff`) to highlight critical front-desk workflows and resolved data discrepancies:
  - **Main Area Composition**: Streamlined the layout to 4 primary stat cards in one row (Appointments Today, Walk-ins Waiting, Tasks Due Today, New Inquiries), Today's Appointments table (primary 8-column card), and My Tasks Today (compact 4-column card).
  - **Information Architecture Decoupling**: Completely removed the redundant "Clinicians on duty" card and "Recent inquiries" strip from the page body; doctor availability now lives in the sidebar "Clinic now" popover and new inquiries are badged in the navigation items.
  - **Data Consistency Across Boundaries**: Guaranteed "Appointments today" precisely matches the schedule table count (`todayAppointments.length`), aligned queries using Asia/Kolkata day boundaries (`startUtc` to `endUtc`), and ensured the doctors online counter reflects online clinicians on duty.
  - **Wording Standard & Flashing Prevention**: Replaced all occurrences of "Live" wording with `"Today's appointments, walk-ins and front-desk tasks"`. Added loading skeleton placeholders to prevent empty-state flashing prior to data arrival.
  - **Verification**: Verified 100% test pass rate across 96 frontend tests and 242 backend tests, 0 typecheck errors, clean build, and captured responsive screenshots across 1440px, 1024px, 768px, and 390px.

- 2026-11-22: Leads Drawer, Board Reachability & Drag and Drop Refinement
  Resolved layout, text clipping, and interaction issues on the staff leads pipeline (`/staff/leads`):
  - **Lead Detail Right-Side Drawer**: Replaced modal with a slide-in right drawer (`w-full sm:w-[480px] md:w-[520px]`, full screen on mobile) featuring stacked field rows with small labels above values and `overflow-wrap: anywhere` wrapping. Formatted phone as a clickable `tel:` link and email as a `mailto:` link, each accompanied by a 1-click Copy button with feedback. Maintained patient conversion, task creation, inline stage selection, assigned owner controls ("Assign to me" / "Unassign"), and the activity timeline.
  - **Full 7-Column Reachable Board**: Configured all 7 columns (New, Contacted, Consultation Booked, Consulted, Follow-up, Closed, Lost) with fixed 280px widths, CSS scroll-snap (`snap-x snap-mandatory`), sticky column headers (`sticky top-0 z-10`), count badges, and a mobile horizontal scroll hint banner.
  - **Enhanced Drag & Drop & Move Control**: Styled card action as a prominent "Move" button opening an accessible stage menu with colored dots. Implemented active drag scaling/outline and drop target highlighting with optimistic board updates, rollback toast on error, lost reason prompt enforcement, and screen reader announcements (`aria-live="polite"`).
  - **Cards & List Truncation**: Truncated long lead names and emails on cards and table list with full value in native `title` tooltips.
  - **Verification**: Verified 100% test pass rate across all 96 frontend tests and 242 backend tests, 0 typecheck errors, clean Vite build, 0 vulnerabilities in audits, and captured 6 responsive screenshots across 1440px and 390px in `docs/screenshots/`.

- 2026-11-22: Doctors Online Popover Fix in Portal Sidebar
  Diagnosed and resolved the unresponsive "Doctors online" button in the sidebar "Clinic now" card:
  - **Root Cause**: The sidebar scroll container (`flex-1 overflow-y-auto overflow-x-hidden`) established a CSS clipping boundary. The popover was positioned with `position: absolute; left: 100%`, which rendered it completely outside the container width, resulting in 100% horizontal overflow clipping (0 visible pixels).
  - **React Portal Mounting**: Refactored the Clinicians on Duty popover to render via `createPortal` directly into `document.body`, completely bypassing sidebar overflow clipping (`overflow-x: hidden`) and z-index constraints.
  - **Dynamic Viewport Positioning**: Computed floating coordinates using `popoverTriggerRef.current.getBoundingClientRect()`, positioning the popover at `rect.right + 12px` and dynamically adjusting for viewport bounds on resize, scroll, and sidebar collapse states (72px rail and 264px expanded).
  - **Mobile Drawer Accordion**: Added inline collapsible roster display in the mobile drawer when clicking "Doctors online".
  - **Verification**: Verified 100% test pass rate across all 97 frontend tests (including new popover toggle and roster test in `staffPortal.test.tsx`), 0 TypeScript type errors, clean Vite build, and 0 audit vulnerabilities.

- 2026-11-22: Light-Mint Glassmorphic Redesign Across Entire Staff Dashboard
  Overhauled the UI/UX across the shared staff portal shell and all 7 sub-pages with zero changes to business logic or API contracts:
  - **Frosted Light-Mint Glass Sidebar (`PortalLayout.tsx`)**: Replaced dark teal sidebar with frosted light-mint glass panel (`bg-[#E6F7F2]/70 backdrop-blur-md border-r border-teal-200/60 shadow-[4px_0_24px_rgba(13,59,62,0.04)]`) with ambient soft radial mint glows. Clean deep charcoal-teal (`#0F292B`) navigation text, muted teal-slate (`#4A6062`) section titles, and active pills highlighted in crisp white (`bg-white/90 text-[#0D3B3E] border border-teal-200/70 shadow-sm`) with a `#3FA396` accent indicator.
  - **Uniform Outline Icon Color System**: Replaced multicolored emojis and icons with uniform outline icons in `#3FA396` (fresh mint-teal) or white on primary deep teal buttons, eliminating mixed and rainbow icons across navigation, cards, and toolbars.
  - **Elevated White Cards & Spacing Tokens**: Styled all page containers, rosters, task cards, and analytics blocks with crisp white elevated cards (`bg-white/90 backdrop-blur-sm border border-teal-100/80 rounded-2xl shadow-sm`) and standardized spacing (`p-6 xl:p-8`, `gap-6` / `space-y-6`).
  - **Sub-Page Styling Polish**:
    - **Overview (`/staff`)**: Single-row 4 stat cards with mint badges (`#3FA396`), 8-col Today's Appointments table with `bg-teal-50/50` thead, and 4-col compact My Tasks Today card with pill status tags.
    - **Appointments (`/staff/appointments`)**: Fast-track check-in scanner in elevated white card, date navigation bar with rounded-full pill buttons, and subtle row hover transitions.
    - **Tasks (`/staff/tasks`)**: Rounded pill tabs, priority select dropdown with subtle border, and elevated white task cards.
    - **Leads Pipeline (`/staff/leads`)**: Pill-shaped view mode toggle (Board / List), 7 Kanban column wrappers styled in soft light-mint translucent panels (`bg-white/70 backdrop-blur-sm border border-teal-100/80 rounded-2xl p-3.5 shadow-2xs`), and right-side slide-in lead drawer.
    - **Patients & Patient 360 (`/staff/patients` & `/staff/patients/:id`)**: Elevated search & filter bar, clean tabular directory with uniform mint arrow buttons, and Patient 360 header dossier card in light-mint glass.
    - **Reports (`/staff/reports`)**: Quick period presets (7d, 30d, 90d) in rounded-full pill buttons, custom date inputs in rounded-full containers, and elevated chart surfaces with text table alternatives.
    - **Notifications (`/notifications`)**: Pill filter tabs and elevated card with unread notification rows subtly tinted with light mint (`bg-[#E6F7F2]/40`).

- 2026-11-22: Typography, Collapsible Sections, Glassmorphism & Spacing Refinements
  Polished the UI/UX across the shared staff portal shell and all sub-pages with zero business logic or state changes:
  - **Visible Glassmorphism & Ambient Glows**: Styled sidebar with `bg-[#E8F8F4]/60 backdrop-blur-xl border-r border-white/70 shadow-[4px_0_24px_rgba(13,59,62,0.05)]` supported by subtle ambient gradient blobs (`bg-teal-300/25 blur-3xl`). Replaced native bright cyan scrollbars with transparent track and subtle thumb (`[scrollbar-width:thin] [scrollbar-color:rgba(63,163,150,0.25)_transparent]`).
  - **Collapsible Navigation Sections**: Added interactive dropdown headers with rotating chevrons (`text-[14px] transition-transform duration-200`) to all four sidebar groups: `WORKSPACE`, `PEOPLE`, `INBOX`, and `CLINIC NOW`. All groups start expanded (`true`) by default, smoothly collapsing and expanding on click, while Reports and the user footer remain permanently pinned.
  - **Proportional Outline Icons**: Scaled all icons across the sidebar and "Clinic Now" to `text-[16px]` and button/tab icons to `text-[14px]`-`text-[16px]` in uniform professional teal (`#3FA396` / `#0D3B3E`, and white on dark primary CTAs).
  - **Typography & Button Spacing**: Standardized page headers with geometric sans-serif hierarchy (`text-2xl font-bold tracking-tight text-[#0F292B]`, subtitle `text-sm text-[#4A6062] mt-1`), compact filter pill track (`p-1 gap-1`) and tabs (`px-3 py-1.5 gap-1.5 text-xs sm:text-sm font-medium rounded-full`), select inputs matching filter bar height (`pl-3.5 pr-10 py-2 text-sm rounded-xl`), and primary CTAs with balanced padding (`px-4 py-2 gap-2 font-medium`).
  - **Sign Out Button Alignment**: Aligned the user footer sign-out button horizontally with `inline-flex items-center gap-1.5 text-xs font-medium` and a `text-[14px]` logout icon.


- 2026-11-22: Appointment Day and Week Views, Real Names & Skeleton Loading Fix
  Resolved three key functional and visual deficiencies on `/staff/appointments`:
  - **Today | Tomorrow | This week Views & URL State**: Implemented a segmented control above the schedule table with three view modes (`Today`, `Tomorrow`, `This week`) alongside the custom date picker and day stepper. State is persisted in URL search parameters (`?view=today|tomorrow|week` and `?date=YYYY-MM-DD`). In `This week` view, appointments are fetched across 7 days using Asia/Kolkata day boundaries (`from` and `to`), grouped by day with clear headers (e.g., `Sun 22 Nov - 0 appointments`), slim rows for empty days, and a total summary line.
  - **Real Names & Additive Populated Fields**: Updated backend `GET /appointments` to project and populate patient information (`name`, `phone`, `patientCode`) and doctor information (`name`, `specialty`, `clinicRoom`) as additive non-breaking fields for staff, while maintaining admin visit reason omissions and privacy standards. The frontend displays real names, patient phone numbers, doctor rooms, and specialties, with a dash `"—"` fallback when data is missing—never falling back to the words `"Patient"` or `"Doctor"`.
  - **Loading Skeleton & View-Specific Empty States**: Added skeleton loader while fetching (`isLoading || (isFetching && appointmentsList.length === 0)`), completely preventing empty-state flashes before data arrives. Empty states clearly specify the active view (e.g., `"No appointments today"`, `"No appointments tomorrow"`, `"No appointments this week"`).
  - **Verification**: Verified 100% test pass rate across 33 backend tests in `appointments.test.ts` and 105 frontend tests across 20 test files in Vitest (including new 7-test suite `StaffAppointmentsPage.test.tsx`), 0 TypeScript type errors, 0 npm audit vulnerabilities, and captured 6 responsive screenshots across 1440px and 390px in `docs/screenshots/`.

- 2026-11-22: Clickable Overview Stat Cards
  Connected the four primary stat cards on the Reception Desk Overview (`/staff`) to their respective functional pages:
  - **Appointments Today & Walk-ins Waiting**: Linked to `/staff/appointments?view=today` for quick access to today's schedule and waiting OPD queue.
  - **Tasks Due Today**: Linked to `/staff/tasks?tab=today` for immediate view of today's pending reception follow-ups.
  - **New Inquiries**: Linked to `/staff/leads` to review and manage incoming new prospective patient inquiries in the Leads pipeline.
  - **Card Enhancements (`StatCard.tsx`)**: Added an optional `to` navigation prop wrapping the card in a React Router `<Link>` with hover transitions (`hover:border-teal-300 hover:shadow-md hover:-translate-y-0.5 group`), icon hover highlights, and accessible keyboard focus states (`focus-visible:ring-2 focus-visible:ring-[#3FA396]`).
  - **Verification**: Verified 100% test pass rate across all 105 frontend tests (including new link assertions in `staffPortal.test.tsx`), 0 TypeScript type errors, and 0 npm audit vulnerabilities.

- 2026-11-22: Leads Pipeline Top Stage Filter Tags & Inquiry Search Box
  Redesigned the staff leads pipeline (`/staff/leads`) to improve inquiry filtering, stage navigation, and lead discovery:
  - **Top Stage Filter Tags Track**: Placed a horizontal scrollable filter track above the board and list views with an 'All' tag (showing total inquiry count) followed by all 7 stage tags ('New', 'Contacted', 'Consultation Booked', 'Consulted', 'Follow-up', 'Closed', 'Lost') with stage-specific colored indicator dots and live count badges.
  - **URL-Synced Stage Navigation**: Selecting a stage tag updates the URL query parameter (`?stage=`) and focuses the view: in Kanban Board mode, it filters the board down to the selected stage column with a quick 'Show all 7 stages' reset banner; in List mode, it queries leads filtered by that stage. Selecting 'All' restores the full 7-column board.
  - **Inquiry Search & Source Filter Box**: Added a search input box ('Search inquiries by patient name, phone, or condition...') and Source filter dropdown ('All Sources', 'Website Form', 'Phone Inquiries', 'Walk-in', 'Referrals') above both Board and List views. Real-time text search filters cards across columns in Board view and queries matching records in List view.
  - **Interactive List Row Inspection**: Made table rows in List view clickable to directly open the Lead Detail right-side drawer.
  - **Verification**: Verified 100% test pass rate across 106 frontend tests and 33 backend tests, 0 TypeScript errors, 0 npm audit vulnerabilities, and updated responsive screenshots at 1440px and 390px in `docs/screenshots/`.

- 2026-11-22: Customizable Pipeline Stages, Direct Stage Card Grid & Sidebar Badge Removal
  Completed the pipeline enhancement based on staff intake operational requirements:
  - **Removed Sidebar Numeric Badge**: Removed the action badge beside 'Leads' in the staff portal navigation sidebar as requested, preventing stale cache counts from lingering.
  - **Dynamic & Customizable Lead Stages**:
    - Created Mongoose model `LeadStage` (`leadStage.model.ts`) with `key`, `title`, `dotColor`, `order`, `isSystem`, `isDeleted`.
    - Implemented API endpoints for full stage management (`GET /leads/stages`, `POST /leads/stages`, `PATCH /leads/stages/:id`, `DELETE /leads/stages/:id`).
    - Protected system default stages from deletion, and enforced a conflict check preventing deletion of any stage containing active leads.
    - Updated `Lead` model and Zod validation to accept dynamic custom stages.
    - Added '+ Add Stage' button with modal in the frontend allowing staff and admin to create custom stages with custom titles and accent colors.
  - **Direct Stage Card Grid (Elimination of Redundant Column Box)**:
    - When a single stage is selected (`selectedStage !== 'all'`), eliminated the redundant text banner and repeated column box container (`● CONSULTATION BOOKED 1`).
    - Lead cards now render directly underneath the inquiry search bar in a clean, spacious responsive grid (`grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4`).
    - When 'All' is selected, the full multi-column Kanban board is displayed horizontally.
  - **Verification**: Verified 100% test pass rate across all 106 frontend tests and 243 backend tests, 0 TypeScript errors, 0 npm audit vulnerabilities, and updated responsive screenshots in `docs/screenshots/`.

- 2026-11-22: Pipeline Custom Stage Deletion, Patient Directory Search Query Alignment & Notification 404 Fix
  Addressed three critical operational issues identified during reception desk workflows:
  - **Custom Stage Deletion UI & Safety Guard**:
    - Added an accessible delete button (`close` icon) on custom (`!s.isSystem`) stage tags in `/staff/leads`.
    - Added a Delete Stage confirmation modal with safety checks: if the stage contains active leads, the delete action is disabled and displays an informative warning advising staff to reassign leads before deletion.
    - Successfully calls `DELETE /api/v1/leads/stages/:id`, invalidating pipeline stages and boards upon deletion. System default stages remain non-deletable.
  - **Patient Directory Search Query Alignment**:
    - Resolved query parameter mismatch where frontend sent `search` while backend expected `q`.
    - Updated `StaffPatientsPage.tsx` to send `q` (and `search`), and updated backend `getPatientsQuerySchema` with a `.transform()` fallback mapping `search` into `q` for guaranteed backward and forward compatibility. Searching by name, phone, email, and patient code now works seamlessly.
  - **Notification Link 404 Resolution & Direct Lead Drawer Opening**:
    - Resolved 404 Page Not Found error caused by notification links lacking role prefixes (e.g. `/leads/:id` or `/tasks?tab=today`).
    - Added smart redirect routes in `frontend/src/routes/index.tsx` for `/leads/:leadId`, `/leads`, `/tasks`, and `/appointments` that route users to the appropriate role portal (e.g. `/staff/leads?leadId=...`).
    - Added `resolveNotificationLink()` helper in `NotificationBell.tsx` and `NotificationsPage.tsx` so existing stored database notifications resolve to proper portal URLs.
    - Updated backend notification dispatchers in `lead.service.ts` and `task.service.ts` to emit `/staff/leads?leadId=...` and `/staff/tasks?tab=today`.
    - Wired `StaffLeadsPage.tsx` to read `?leadId=...` and automatically open the Lead Details drawer when arriving from a notification link.
  - **Verification**: Verified 100% test pass rate across 244 backend tests (31 test files) and 108 frontend tests (20 test files, including new tests in `staffPortal.test.tsx`), 0 TypeScript errors, and 0 npm audit vulnerabilities.

- 2026-11-23: Drag-and-Drop Pipeline Stage Reordering, Universal Stage Deletion & General Task Creation
  Completed pipeline and task enhancements:
  - **Drag-and-Drop Stage Reordering (`PUT /leads/stages/reorder`)**:
    - Enabled HTML5 drag-and-drop on all stage pills in the top filter track of `/staff/leads`. Staff can drag any pill left or right to reorder the sequence.
    - Added backend route `PUT /api/v1/leads/stages/reorder` and controller to persist new ordering indexes.
    - Synchronized Kanban board columns and card Move menus to follow the updated custom order instantly.
  - **Universal Stage Deletion with Dynamic Intake**:
    - Removed system stage deletion restrictions; all stages can now be deleted provided they contain 0 active leads and at least one stage remains in the pipeline.
    - Implemented dynamic intake routing in `lead.service.ts` so new inquiries from the public website or staff intake land on whichever active stage is currently first in the pipeline order.
  - **General Task Creation Fix**:
    - Resolved the "Validation failed" error when creating general follow-up reminders in `/staff/tasks`.
    - Made `assignedTo` optional in `createTaskSchema` (defaulting to the authenticated caller if not provided), and made `patientId` / `leadId` optional for administrative checklist items while preserving patient-scoping checks for doctors.
  - **Verification**: Verified 100% test pass rate across 245 backend tests (31 test files) and 110 frontend tests (20 test files), 0 TypeScript errors, and 0 npm audit vulnerabilities.

- 2026-11-23: Appointments Date Range & Direct Calendar Picker, Universal Task Deletion, Internal Notes Deletion & Global Back Navigation
  Completed desk operational workflow enhancements:
  - **Appointments Schedule Navigation & Date Range Filtering (`/staff/appointments`)**:
    - Removed chevron arrow steppers (`<` and `>`) beside the `Today | Tomorrow | This week` tab track.
    - Implemented whole-box clickability for the date picker using programmatic `.showPicker()`, ensuring clicking anywhere on the date badge immediately opens the calendar picker.
    - Added interactive toggle between **Specific Date** and **Date Range** modes. In Date Range mode, staff can specify `From` and `To` dates, triggering backend `from` and `to` ISO queries with full timezone fidelity.
  - **Universal Task Deletion Across All Tabs (`/staff/tasks`)**:
    - Added a Delete action with confirmation modal to tasks across all tabs (`Today`, `Upcoming`, `Overdue`, `Completed`).
    - Added "Delete Task" action inside the Edit Task modal.
    - Soft-deletes tasks via `DELETE /api/v1/tasks/:id` and invalidates task counters and lists.
  - **Patient Directory (Patient 360) Internal Notes & Tasks Deletion (`/staff/patients/:id`)**:
    - Updated backend `note.service.ts` to allow staff and admin to soft-delete internal administrative notes (`visibility: 'internal'`), while strictly preserving the clinical integrity protection that prevents deleting finalized doctor consultation notes.
    - Added Delete button and confirmation modal for internal notes under Patient 360 > Internal Notes tab.
    - Added Delete button and confirmation modal for linked tasks under Patient 360 > Tasks tab.
    - Enhanced breadcrumb navigation with an explicit "Back to Patients" button.
  - **Global Top-Left Back Navigation (`PortalLayout.tsx`)**:
    - Added a persistent Back button (`arrow_back`) in the sticky top header bar beside the page title across all portal views, enabling one-click navigation back to the previous screen.
  - **Verification**: Verified 100% test pass rate across 246 backend tests (31 test files) and 110 frontend tests (20 test files), 0 TypeScript errors across backend and frontend, and 0 npm audit vulnerabilities.

- 2026-11-23: Staff Portal Design System Stabilization, Layout Gutter, Central Label Mapping & RowActions Pattern
  Executed a comprehensive UI and layout stabilization pass across the staff portal (inherited by doctor and admin portals):
  - **Top Bar & Navigation Hierarchy**:
    - Top bar strictly renders breadcrumbs (`Staff / [Section]`) and clinic name (`Bandra West Clinic`), eliminating redundant repeated page headings.
    - Contextual back arrow appears solely on sub-pages (e.g. `/staff/patients/:id`), removing misplaced back navigation from top-level hubs.
    - Page H1 matches the active sidebar label (`Overview`, `Appointments`, `Leads`, `Patients`, `Tasks`, `Reports`) with an explanatory subtitle.
  - **Layout Stability & Bottom Grey Bar Resolution**:
    - Applied `scrollbar-gutter: stable;` on `html` and main scroll containers, eliminating sideways jumping when switching between short and scrollable pages.
    - Resolved the mystery grey bar at the bottom center of the screen, which was Chrome's native overlay horizontal scrollbar thumb produced by 1px container overflow; resolved via strict `overflow-x: hidden;` and `min-w-0` constraints with zero horizontal overflow across 1440px, 1024px, 768px, and 390px viewports.
  - **Sidebar & Inbox Group**:
    - Removed collapsible behavior from `INBOX`; `Notifications` item is permanently visible with its unread badge.
    - Removed redundant empty vertical spacer gaps in the navigation drawer.
  - **Single Central Label Map (`src/lib/labels.ts`)**:
    - Created a single source of truth for all system enums (appointment status, appointment type, lead stage, lead source, task priority, task status, patient status, user status, doctor approval, gender, and role) formatted in clean sentence case with zero raw underscores.
    - Added automated unit tests (`labels.test.ts`) and regression assertions (`enumLeakPrevention.test.tsx`) preventing raw underscored or lowercase enum text from reaching rendered DOM elements.
  - **Component Library Enhancements**:
    - `StatusChip`: Standardized dot + text chip with semantic color tokens (`success`, `warning`, `error`, `info`, `teal`, `neutral`, `primary`) and active pulse animation. Appointment `Type` column uses a neutral chip without repeating status.
    - `RowActions`: Replaced loose text links and visible red trash icons with a single primary button and accessible `more_vert` dropdown menu.
    - `ConfirmModal`: Standardized accessible dialog for all destructive actions (cancel appointment, delete task, delete note).
    - `Icon`: Accessible wrapper for Material Symbols.
  - **Verification**:
    - 136 frontend unit & integration tests passing across 23 test files (including new `labels.test.ts`, `enumLeakPrevention.test.tsx`, `portalComponents.test.tsx`).
    - 246 backend tests passing across 31 test files.
    - 0 TypeScript compiler errors (`tsc -b --noEmit`).
    - 0 npm audit vulnerabilities in frontend and backend.
    - Production Vite build passing in 724ms.

- 2026-11-23: Staff Portal Refinements: Appointments State Machine, Dynamic Leads Pipeline with Stage Drag-and-Drop, Tasks Live Tab Counts & Walk-in Slot Sync
  Completed comprehensive UI/UX refinements across the 4 core staff portal pages and walk-in flows:
  - **Global Navigation (`PortalLayout.tsx`)**:
    - Restored persistent borderless Back button (`arrow_back`) in the sticky top header bar across all portal pages beside breadcrumbs, triggering immediate `navigate(-1)` backwards navigation.
  - **Appointments Schedule (`/staff/appointments`)**:
    - Enforced compact 56px rows (`h-14 py-2.5 px-4`), consistent single-digit hour time formatting (`9:00 AM`), and patient identifier secondary text (`APT-XXXXXXXX`, patient code, and phone).
    - Implemented strict state machine in `RowActions`:
      - `booked`: Primary `Check In`; More menu: `Reschedule`, `Cancel`, `Mark no-show` (dynamically rendered only after slot start time has elapsed), `Pass`.
      - `checked_in`: Primary `Pass`; More menu: `No-Show`, `Cancel`.
      - `completed`, `cancelled`, and `no_show`: Primary `Pass` only.
    - Added `"Not arrived"` badge indicator on past-due booked appointment rows.
    - Cancelled and no-show appointments sorted to the bottom of all lists and tables, styled with muted opacity (`opacity-60 bg-slate-50/50`).
  - **Leads Pipeline Kanban (`/staff/leads`)**:
    - Restored dynamic pipeline stages: "Add Stage" button with color picker modal (`POST /api/v1/leads/stages`) and stage deletion with zero-lead guard (`DELETE /api/v1/leads/stages/:id`).
    - Restored HTML5 drag-and-drop on stage pills for instant pipeline reordering, persisted via `PUT /api/v1/leads/stages/reorder`.
    - Removed the 6-dot (`drag_indicator`) handle icon from in front of each stage chip for a clean aesthetic while keeping stage pills draggable.
    - Added a visible custom horizontal scrollbar below the stage filter track (`custom-horizontal-scrollbar` in `index.css`) with a rounded mint track (`rgba(204, 237, 232, 0.4)`) and teal thumb (`#7a9896` / `#3fa396`) for seamless horizontal scrolling across all stages.
    - Single-stage card grid and multi-column Kanban board with smooth scroll. Empty columns display `"No leads"` and accept card drops.
    - Full drag-and-drop of lead cards and card Move menu verified across all columns.
  - **Tasks Management (`/staff/tasks`)**:
    - Live tab count badges (`Today 1`, `Upcoming 0`, `Overdue 0`, `Completed 0`).
    - Rows display title, tooltip-truncated description (`title`), clickable patient/lead links, due date formatted as `Mon 23 Nov`, priority `StatusChip`, and assignee avatar.
    - Converted task actions to `RowActions`: `Edit` as primary button, `Delete` in More menu routed through `ConfirmModal`. Completed rows visually muted.
  - **Walk-in Slot Synchronization & Counter Synchronization (`WalkInModal.tsx` & `StaffOverviewPage.tsx`)**:
    - Integrated slot timing selection in `WalkInModal`: staff can issue an immediate OPD token or pick any available pre-scheduled slot today (`/doctors/:id/slots`).
    - Synchronized slot reservations and cache invalidation (`doctor-slots`), ensuring walk-in slots are reflected across calendars.
    - Fixed "Appointments Today" and "Walk-ins Waiting" stat cards on Reception Desk Overview to strictly filter active visits (`status !== 'cancelled' && status !== 'no_show'`) and update immediately on cancellation.
  - **Verification**:
    - Dedicated test suites verifying no-show timing visibility, action sets, lead stage drag-and-drop reordering, custom stage deletion, task counts, and patient chips.
    - All 24 frontend test suites (142 tests) and 31 backend test suites (246 tests) passing, 0 TypeScript errors, 0 npm audit vulnerabilities. Production build passing in 529ms.

- 2026-11-23: Cormorant Garamond Typography Integration, Public Navbar Polish & "Why Choose Us?" Section Header
  - **Typography Styling**:
    - Integrated `@fontsource/cormorant-garamond` (weights 500, 600, 700, and 600-italic) into the design system tokens (`--font-display` and `--font-editorial`).
    - Applied Cormorant Garamond in standard title-case across all primary landing page headings: Hero headline (`Healthcare, made simpler. Care that connects.`), "Why Choose Us?", "Doctors available this week", "Explore by Specialty", "How MedConsults Works", and "Visit Our Clinic".
  - **Public Navbar Polish (`PublicLayout.tsx`)**:
    - Enlarged signed-out header action buttons to 40px height (`h-10 text-sm font-semibold`), giving "Sign in" and "Book appointment" balanced visual weight and comfortable touch targets.
    - Added subtle calendar icon to "Book appointment" with primary teal gradient and shadow elevation.
    - Upgraded desktop navigation capsule typography from `text-xs` to `text-sm font-semibold` with balanced padding (`px-4.5 py-2`) and frosted glass aesthetic.
  - **Trust Strip "Why Choose Us?" Soft Frosted Mint-Sage Enclave (`HomePage.tsx`)**:
    - Replaced the dark architectural grid box with an airy, soft frosted mint-sage enclave (`bg-gradient-to-b from-[#E6F4F1] to-[#DCF0EC]`, `border border-teal-200/80 rounded-[36px]`) with zero grid lines.
    - Integrated the centered "Why Choose Us?" Cormorant Garamond display title and subtitle inside the top of the enclave container.
    - Designed 4 crisp white cards with clinical photos, removing the green icon badges for an unobstructed photo view, adding subtle category chips (`Zero Advance`, `Guaranteed Slot`, `Live Token`, `In-Person`), large Cormorant Garamond numerals (`01`, `02`, `03`, `04`), and Title Case headings.
    - Fixed click highlight behavior (`outline-none focus:outline-none select-none`, `draggable={false}`) preventing golden focus lines or selection artifacts.
    - Managed vertical spacing and photo aspect ratio (`16/9`), reducing overall section height by ~150px for a compact, balanced viewport fit.
  - **Verification**:
    - All 24 frontend test suites (142 tests) passing.
    - 0 TypeScript compiler errors.
    - Production Vite bundle built cleanly in 626ms.
    - 0 npm audit vulnerabilities in frontend and backend.

- 2026-11-23: Staff Clinicians Directory Page (`/staff/doctors`), Live Status Sync & Dr. Tapas Account Renaming
  - **Account & Seed Reconciliation**:
    - Renamed primary doctor account `dr1@gmail.com` to "Dr. Tapas" (Cardiology, Room 101, fee ₹1200) with password `Tapas@123`.
    - Cleaned up legacy demo `dr1@medconsults.example` duplicate and re-assigned its clinical appointments directly to Dr. Tapas.
    - Updated `seed.ts` and `createDoctorAccount.ts` so future seeds maintain Dr. Tapas without duplicate entries.
  - **Backend Protected Directory Endpoint (`GET /api/v1/doctors/directory`)**:
    - Restricted to authenticated `staff` and `admin` roles, preserving doctor privacy from the public website.
    - Returns full specialist profiles with direct phone and email contact details, assigned clinic room, consultation fee, live presence status (`isOnline`), today's on-duty shift hours, and aggregate stats (`total`, `onlineCount`, `onDutyCount`, `offDutyCount`).
    - Supports status filtering (`status=online`, `on_duty`, `offline`) and text search (`q=...`).
  - **Staff Clinicians Directory Screen (`/staff/doctors`)**:
    - Added dedicated `/staff/doctors` route and sidebar navigation link under `PEOPLE` -> `Doctors`.
    - Integrated with **fast 3-second visibility-aware polling** (`refetchInterval: 3000`) and `refetchOnWindowFocus: true` for instant status synchronization when doctors toggle online/offline.
    - Added manual "Sync Live" button with animated spinning indicator.
    - Designed responsive specialist cards with initials avatar, pulsing online/offline badge, click-to-call phone (`tel:...`), click-to-email (`mailto:...`), clinic room, standard fee, and today's shift hours.
    - **Interactive StatCard Filters**: Transformed top 4 metric cards (`Total Specialists`, `Online Now`, `On Duty Today`, `Off Duty`) into interactive clickable filter triggers with active teal token ring and background tint.
    - **Board & List View Toggle**: Added accessible view switcher between Board view (default responsive cards) and List view (accessible clinical table with avatar, status chips, phone/email links, room, fee, and shift details).
    - Removed redundant lower filter tab bar and removed action buttons from doctor cards to maintain a clean clinical focus.
    - Updated sidebar's "Clinic Now" compact card to link directly to `/staff/doctors` from the popover footer and mobile drawer.
  - **Verification**:
    - 32 backend test suites (250 tests) passing with 0 failures.
    - 26 frontend test suites (159 tests) passing with 0 failures.
    - 0 TypeScript errors across both frontend and backend projects.
    - 0 npm audit vulnerabilities.

- 2026-12-04: Phase 10, Admin Portal (`/admin`)
  - **Backend**:
    - `POST /doctors/:id/approve` and `POST /doctors/:id/block` accept an optional `reason` (trimmed, max 500 characters, plain text). It is stored only in the audit log entry's `meta`, never on the doctor.
    - Approving a doctor who was blocked writes the distinct audit action `DOCTOR_UNBLOCKED` and returns "Doctor unblocked successfully and access restored." There is no separate unblock endpoint.
    - `GET /doctors/admin/list` accepts `online=true|false`, using the same rule as the UI: online means `isOnline` is true and the last heartbeat is younger than 2 minutes.
  - **Frontend**:
    - Admin shell in `PortalLayout`: "Admin" label, Workspace (Overview, Doctor approvals with pending badge, Appointments), People (Doctors, Users), Inbox (Notifications), a Clinic now card collapsed by default (doctors online of total, patients waiting, pending approvals) and pinned Reports, Settings and Audit log.
    - Pages: Overview, Doctor approvals, Appointments (reuses the staff schedule; visit reason never shown), Doctors, Users, Reports (staff reports plus leads over time, doctor workload, no-shows, top staff and CSV export), Settings, Audit log.
    - New shared parts, documented in `docs/DESIGN_SYSTEM.md`: `PresenceDot`, `ErrorState`, `useUnsavedChangesGuard`. The shared `Table` now renders the staff table pattern with token classes. Label maps added for audit actions, audit entities and presence.
  - **Decisions**:
    - Admin files use token classes only. The hardcoded hex values in staff and doctor pages are left for a later cleanup pass.
    - Parity with the staff portal is proved by `adminParity.test.tsx`, which resolves classes to token values, instead of browser screenshots.
    - Lint stays as `tsc`; no new tooling.
    - `dompurify` raised from 3.4.18 to 3.5.0 in `package-lock.json` (within the existing `^3.4.18` range) to clear advisory GHSA-hrxw-jjj6-2g2j.
  - **Verification**:
    - Frontend: 29 test files, 216 tests passing (admin portal suite 44 tests, parity suite 1 test).
    - Backend: 32 test files, 258 tests passing.
    - 0 TypeScript errors in both projects; lint (`tsc`) clean; production build succeeds.
    - 0 npm audit vulnerabilities in frontend and backend.

- 2026-12-13: Phase 11, Transactional Email (SMTP), Automated Reminders (`node-cron`), and Live Queue (Socket.io)
  - **Email (SMTP)**:
    - Kept dev/test console fallback when SMTP variables are omitted; production enforces `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `EMAIL_FROM` in `env.ts`. Added `REMINDERS_ENABLED` (default `false`; name-only in `backend/.env.example`).
    - Upgraded `email.service.ts` with `escapeHtml`, plain text + simple HTML templates (no images or tracking pixels) for verification, password reset, staff set-password, booking confirmation, reschedule, cancellation, and reminders, plus timeout and up to 2 retries with backoff. Failures log template and error code only (never addresses or tokens) and never break callers.
  - **Reminders (`node-cron`)**:
    - Added `reminder24SentAt` and `reminder2SentAt` fields + indexes on `Appointment`.
    - `reminder.service.ts` runs every 5 minutes when `REMINDERS_ENABLED=true` and `NODE_ENV !== 'test'`, atomically claiming `booked` appointments via `findOneAndUpdate` for verified patients in the 24h (`23.5h–24.5h`) and 2h (`1.5h–2.5h`) windows, skipping appointments booked inside those windows, cancelled, or no-show, and sending both email and in-app notification.
  - **Live Queue (Socket.io)**:
    - Attached Socket.io to HTTP server (`backend/src/realtime/socket.ts`) with JWT handshake auth, blocked-user rejection, `CORS_ORIGINS`, per-IP rate limiting, token-expiry/logout/block disconnect, and `user:{id}`, `doctor:{doctorId}`, `clinic` rooms.
    - Emits non-PII `appointment.changed`, `queue.changed`, `notification.created`, and `doctor.presence` events strictly after DB writes.
    - Frontend `src/lib/socket.ts` + `src/lib/useRealtime.ts` invalidate TanStack Query caches, pause 15s/30s/60s polling while connected, fall back to polling when disconnected, show a `"Reconnecting"` `StatusChip` in `PortalLayout`, and update live queue position on `PatientOpdPassesPage`.
  - **STYLE LOCK Extension**: Replaced all remaining `rgb(...)`/`rgba(...)` color literals in `frontend/src` (including `StaffLeadsPage.tsx` stage dots, `Card.tsx`, `Toast.tsx`, `PortalLayout.tsx`, `PublicLayout.tsx`, `ParallaxScene.tsx`, `StaffDoctorsPage.tsx`) with `@theme` tokens, and extended the `STYLE LOCK` test in `doctorPortal.test.tsx` to fail on `rgb()`, `rgba()`, `hsl()`, and `hsla()` literals.
  - **Verification**:
    - Backend: `typecheck` clean, 36 test files / 274 tests passing (including `email.test.ts`, `reminders.test.ts`, `socket.test.ts`), 0 vulnerabilities in new packages (2 pre-existing moderate advisories on `mongodb <7.9.0` via `mongoose`).
    - Frontend: `typecheck`, `lint`, and `build` clean, 30 test files / 218 tests passing (including `realtime.test.tsx` and extended `STYLE LOCK`), 0 npm audit vulnerabilities.
  - **Parity proof** (`adminParity.test.tsx`, staff overview against admin overview, classes resolved to theme tokens):

    | Element | Properties | Staff and admin (identical) |
    |---|---|---|
    | Sidebar | background, colour, font | #E8F8F4/60 · #0F292B (on-surface) · Plus Jakarta Sans |
    | Active nav item | background, colour, font, size, weight | white/90 · #0D3B3E (primary) · Plus Jakarta Sans · 14px · 600 |
    | H1 | colour, font, size, weight | #0F292B (on-surface) · Plus Jakarta Sans (headline) · 24px · 700 |
    | Subtitle | colour, font, size, weight | #4A6062 (on-surface-variant) · Plus Jakarta Sans · 14px · 400 |
    | Body text | colour, font, size, weight | #0F292B (on-surface) · Plus Jakarta Sans · 16px · 400 |
    | Table header | colour, font, size, weight, tracking, case | #4A6062 (on-surface-variant) · Plus Jakarta Sans · 12px · 600 · 0.05em · uppercase |
    | Table header surface | background | teal-50/50 |
    | Button (primary) | background, colour, font, focus ring | #0D3B3E (primary) · white · Plus Jakarta Sans · #3FA396 (secondary) |
    | StatusChip | background, colour, font, size, weight | teal-50 · teal-800 · Plus Jakarta Sans · 11px · 500 |
    | Stat card title | colour, font, size, weight, tracking, case | #4A6062 (on-surface-variant) · Plus Jakarta Sans · 12px · 600 · 0.05em · uppercase |
    | Stat card value | colour, font, size, weight | #0F292B (on-surface) · Plus Jakarta Sans (headline) · 24px · 700 |
    | Stat card surface | background | white |
    | Focus ring (nav item, stat card) | ring colour | #3FA396 (secondary) |

    One difference was found and fixed: admin table headers used the shared `Table` (bold, #F4FBF9 header) while staff tables use a semibold header on teal-50/50. `Table` now renders the staff pattern.

- 2026-12-14: First-Time Admin Setup & Admin Invites
  - Added `SETUP_TOKEN` (optional, min 32 chars) in `env.ts` and `backend/.env.example`.
  - Implemented `GET /api/v1/setup/status` and `POST /api/v1/setup/admin` with constant-time token comparison (`crypto.timingSafeEqual`), atomic single-document claim (`SetupState`), strict IP rate limiting, `SETUP_ADMIN_CREATED` audit logging, and permanent `404` lock once an admin exists.
  - Added `/setup` (`SetupPage.tsx`), conditional `"First-time setup"` link on `/team/sign-in`, admin invite confirmation modal (`ConfirmModal`) on `AdminUsersPage.tsx`, and backend last-admin block/demotion guards in `user.service.ts`.

- 2026-12-14: Production Go-Live, Brevo HTTPS Email, and Public Release Polish
  - Deployed frontend SPA to Vercel (`https://crm-med-consults.vercel.app`) and Express API to Render with MongoDB Atlas.
  - Added `EMAIL_PROVIDER=brevo_api` (recommended for production) using Brevo's transactional HTTPS API (`BREVO_API_KEY`) with `smtp` retained as an optional fallback, plus sanitized `[email]` diagnostics and `[auth]` request logging.
  - Extended email verification links to 24 hours across token TTL, email copy, and `CheckEmailPage`, fixed resend token invalidation and inline email handling, made `MONGODB_URI_TEST` required only when `NODE_ENV=test`, and limited email skipping to `isDemo=true` accounts and reserved/fake domains.
  - Polished repository for public release: added MIT `LICENSE`, moved UI reference to `docs/design-reference/`, curated 6 README screenshots in `docs/readme/`, removed `skills-lock.json` and extra screenshots, and rewrote `README.md`.

## 4. Open Items, Decisions & Backlog

- Optional Features Backlog: Detailed breakdown of deferred nice-to-have features and explicit out-of-scope boundaries are tracked in [docs/OPTIONAL_FEATURES.md](OPTIONAL_FEATURES.md).
- Production Email Provider: Decided — Brevo HTTPS transactional API (`EMAIL_PROVIDER=brevo_api`, recommended) with SMTP (`EMAIL_PROVIDER=smtp`) as an optional fallback.
- Home Page & Patient Dashboard Variants: Completed using `docs/design-reference/` Clinical Prestige tokens.
- Real-time Architecture: Completed — Socket.io rooms (`user:{id}`, `doctor:{doctorId}`, `clinic`) with automatic visibility-aware polling fallback.
