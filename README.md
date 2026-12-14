# MedConsults CRM

MedConsults CRM is a single-clinic customer relationship management (CRM) and out-patient department (OPD) booking platform designed for a clinic located in Bandra West, Mumbai. This is a portfolio project using fictional demo data only and is not intended for real clinical use.

## Project Status

- **Backend (Complete)**: Express 5 and TypeScript API in strict mode, MongoDB Atlas connection with parallel in-memory test runner (`mongodb-memory-server`), full REST API + Socket.io live queue + `node-cron` reminders across auth, users, doctors, patients, leads, appointments (including reception check-in by code), queue, notes, tasks, notifications, reports, settings, and audit logs.
- **Frontend (Patient Journey Complete & Live)**: React 19 single-page application built with Vite, TypeScript strict mode, and Tailwind CSS v4 implementing the Clinical Prestige design system. Full patient journey implemented end-to-end:
  - Doctor Discovery (`/doctors`): Search box with 300ms debounce, 8 specialty chips, "Available today" toggle, URL filter synchronization, initials avatars, loading skeletons, empty state, and retryable error state.
  - Doctor Profile & Booking (`/doctors/:id`): Clinician dossier, qualifications, languages, fee, room, sticky booking panel, 14-day date strip + 30-day picker, morning/afternoon/evening grouped slots, 120-char reason with counter, conflict (409) handling with slot reload and form preservation, auth redirect and state restoration, non-patient message, unverified email banner with resend, and 404 for unapproved doctors.
  - Booking Confirmed (`/appointments/:id/confirmed`): Live digital `QueuePass` with client-side inline SVG QR code, appointment details, "Pay at clinic" badge, "Estimated wait is shown on the day" notice, browser calendar `.ics` download, `@media print` print stylesheet, and strict ownership 404 guard.
  - Patient Portal (`/patient`): Personalized greeting, next appointment card with live pass, upcoming appointments, recent consultations with finalised shared notes, demographic profile summary from `GET /patients/me`, unverified email alert with resend, and designed empty/loading states.
  - Appointments Management (`/patient/appointments`): Tabs (Upcoming, Past, Cancelled), cancel modal with 2-hour window rule enforcement, reschedule modal with slot picker, and links to passes.
  - Digital OPD Passes (`/patient/opd-passes` & `/patient/passes`), Shared Notes (`/patient/notes`), and Profile (`/patient/profile`).
  - Notifications System: Reusable `NotificationBell` in `PortalLayout` top bar with unread count badge, dropdown with mark-read, 60s visibility-aware polling, and a full `/notifications` center.
- **Frontend (Staff / Reception Portal Complete & Live)**: Full reception desk suite implemented under `/staff`:
  - Reception Desk Overview (`/staff`): 4 KPI cards (new leads today, appointments today, walk-ins waiting, follow-ups due), live appointments roster with check-in button, "My tasks today" checklist with optimistic complete/reopen mutations, online clinicians monitor, recent leads strip with source tags, and visibility-aware 30-second polling.
  - Leads Pipeline (`/staff/leads`): 7-column Kanban board (`new`, `contacted`, `consultation_booked`, `consulted`, `follow_up`, `closed`, `lost`), HTML5 drag-and-drop, keyboard/touch "Move to" menu, optimistic stage updates with automatic rollback, lost reason requirement modal, board/list toggle with search, source filters and pagination, new lead intake modal with consent-only WhatsApp checkbox, and lead detail drawer with 1-click patient conversion.
  - Patient Directory & Patient 360 (`/staff/patients` & `/staff/patients/:id`): Searchable patient table with status filter and registration modal. Patient 360 dossier card with quick action buttons ("Book Appointment", "Add Note", "Add Task", "Edit Details") and 5 tabs (Overview, Appointments, Internal Notes, Tasks, Activity). Doctor clinical notes and diagnoses are strictly excluded and never rendered in staff views.
  - Appointments Schedule & Fast-Track Check-In (`/staff/appointments`): Schedule with date navigation, status and doctor filters, search, state machine row actions, and barcode scanner check-in station (`GET /appointments/by-code/:code` -> verification card -> `POST /appointments/check-in-by-code`).
  - Staff Tasks & Follow-ups (`/staff/tasks`): Filterable task tabs (Today, Upcoming, Overdue, Completed) with optimistic completion and priority badging.
  - Clinic Performance Reports (`/staff/reports`): Summary metrics with previous period percentage comparison, leads by source bar chart with accessible tabular alternative, pipeline funnel step chart, and date range picker with 366-day limit enforcement.
  - Quick Desk Modals: Reusable `WalkInModal` with patient lookup/registration, doctor selection, and printable token slip, and `NewLeadModal` with consent-only WhatsApp updates checkbox.
- **Frontend (Doctor Portal Complete & Live)**: Full clinician suite implemented under `/doctor` matching the staff portal design system with 100% token, font, spacing, and component parity:
  - Doctor Overview (`/doctor`): 4 KPI cards (today's patients, waiting, in consultation, completed), live OPD queue with single-consultation state machine enforcement (disabling Call In when consultation in progress, 409 handling, no-show slot start timing guard), visibility-aware 15-second polling, and tabbed personal statistics (7, 30, and 90 days).
  - Appointments Calendar (`/doctor/calendar`): Week (default), Day, Month, and Agenda views with availability shading, blocked leave markers, and accessible appointment detail `Drawer`.
  - Availability & Leave Manager (`/doctor/availability`): Recurring weekly session intervals, slot duration selector (10, 15, 20, 30 min), planned leave manager, real-time slot preview generator, client overlap validator, and unsaved changes protection.
  - Doctor Tasks (`/doctor/tasks`): Filterable task tabs (Today, Upcoming, Overdue, Completed) scoped to the doctor's own patients with optimistic completion.
  - Doctor Profile (`/doctor/profile`): Editable bio, qualifications, languages, consultation fee, clinic room (`PATCH /doctors/me`), name and phone (`PATCH /users/me`), with read-only specialty, registration number, and approval status chip.
  - Assigned Patients Directory (`/doctor/patients`): Search (`q`), age and gender calculation from DOB, visit counts, last visit date, next appointment, desktop table and mobile card layout, and pagination.
  - Patient Workspace (`/doctor/patients/:id`): Clinician dossier header with quick actions, three dedicated tabs (Overview, Consultation Notes, Tasks), and friendly 404 clinical not-found page for patients not under this doctor's care.
  - Clinical Consultation Notes & Editor (`/doctor/notes` & `DoctorNotesEditor.tsx`): Scoped to authored notes via `GET /notes?author=me`, filters (status, visibility, patient, date range). Plain text editor with 5000 char counter, 5 heading template buttons, explicit visibility selector with helper text, draft chip, 5-second inactivity autosave, unsaved changes warning, ConfirmModal for finalise locking and draft deletion, correction addendum linking via `amends`, and self-assigned follow-up task creation.
  - Doctor Approval Gate (`DoctorApprovalGate`): Reassuring status screen when approvalStatus is pending or blocked, restricting access to other doctor pages while keeping Profile and Sign out available.
- **Frontend (Admin Portal Complete)**: Clinic administration under `/admin`, using the same shell and design system as the staff and doctor portals:
  - Overview (`/admin`): Patients, doctors online of total, appointments today, pending approvals and new leads this week, with a pending approvals list, today's appointments by status and doctor presence (online means a heartbeat younger than 2 minutes).
  - Doctor approvals (`/admin/approvals`) and Doctors (`/admin/doctors`): Approve, Block and Unblock through a confirmation with an optional reason recorded only in the audit log; doctor directory with status, specialty and presence filters and a detail drawer.
  - Users (`/admin/users`): Directory with search and role and status filters, create staff or admin (set-password email), edit name, phone and role, block and unblock. Admins cannot change their own role or block themselves.
  - Appointments (`/admin/appointments`): The reception schedule with admin permissions; the visit reason is never shown to admin.
  - Reports (`/admin/reports`): Staff reports plus leads over time, doctor workload, no-shows, top staff and CSV export.
  - Settings (`/admin/settings`) and Audit log (`/admin/audit-log`): Clinic details and booking rules with validation and unsaved-changes protection; filterable audit trail with a detail drawer.

## Planned Features

- Leads Pipeline: Capture inquiries, stage transitions, and conversion to registered patients.
- Patient 360: Comprehensive patient record, contact profile, and full interaction timeline.
- Appointments and OPD Queue: Appointment booking with slot conflict prevention and digital sequential OPD queue tokens.
- Tasks and Follow-ups: Task assignment, due date monitoring, and completion tracking.
- Clinical and Consultation Notes: Tiered note visibility (author-only clinical notes, patient-shared notes, internal staff notes).
- Reports: Operational metrics, lead sources, and doctor workload reporting.
- Audit Log: Logging of critical actions, access changes, and patient data views.
- Role-Based Access Control: Four distinct roles (patient, doctor, staff/receptionist, admin) with strict permission boundaries.

## Technology Stack

- Runtime: Node.js (Active LTS)
- Backend: Express, TypeScript, Mongoose, Zod
- Security and Utilities: Helmet, CORS, Express Rate Limit, Express Mongo Sanitize
- Frontend: React, Vite, TypeScript, Tailwind CSS, React Router
- Database: MongoDB Atlas
- Testing: Vitest, Supertest

## Architecture

The project is structured as a monorepo consisting of:
- Backend API: Express 5 application written in TypeScript providing RESTful JSON endpoints.
- Frontend SPA: React single-page application built with Vite and Tailwind CSS.
- Databases: Two separate MongoDB Atlas databases on a single cluster:
  - Development database: medconsults_crm
  - Test database: medconsults_crm_test (isolated; tests never touch development data)

## Folder Structure

```text
CRM_MedConsults/
├── backend/            Express and TypeScript API, configuration, tests, and scripts
├── design/ui-reference/ UI reference specifications, color tokens, and layout references
├── docs/               Detailed technical specification and architecture documentation
├── frontend/           React and Vite single-page application
├── .gitignore          Root Git ignore rules for secrets, dependencies, and build artifacts
└── README.md           Project overview, setup instructions, and architecture guide
```

## Getting Started

### Prerequisites

- Node.js (Active LTS version)
- Git
- MongoDB Atlas cluster account (or local MongoDB instance)

### Installation and Setup

1. Clone the repository:
```bash
git clone https://github.com/Tapas7t/CRM_MedConsults.git
cd CRM_MedConsults
```

2. Install backend and frontend dependencies:
```bash
npm --prefix backend install
npm --prefix frontend install
```

3. Configure environment files:
- Copy backend template:
  ```bash
  cp backend/.env.example backend/.env
  ```
- Copy frontend template:
  ```bash
  cp frontend/.env.example frontend/.env
  ```

4. Populate environment variables:
- Open backend/.env and configure your MongoDB connection string and JWT secrets.
- Open frontend/.env and verify the API base URL.

### Running the Application

Execute these commands from the project root:

- Start backend development server:
  ```bash
  npm --prefix backend run dev
  ```
- Start frontend development server:
  ```bash
  npm --prefix frontend run dev
  ```
- Run backend integration tests:
  ```bash
  npm --prefix backend test
  ```
- Seed development database with demo data:
  ```bash
  npm --prefix backend run db:seed
  ```
- Reset and reseed development database:
  ```bash
  npm --prefix backend run db:seed:reset -- --confirm
  ```

### Creating an Admin User

On a fresh hosted deployment:
1. Set `SETUP_TOKEN` (minimum 32 random characters) in your backend environment.
2. Open `/setup` (or click **First-time setup** on `/team/sign-in`) to create the first verified, active administrator account.
3. Remove `SETUP_TOKEN` from your environment after the admin is created (the endpoint also locks permanently once any admin exists).

For local development, the one-time CLI script remains available as a fallback (`ADMIN_EMAIL` and `ADMIN_PASSWORD`, never hardcoded):

```bash
npm --prefix backend run create-admin
```

- The password is validated against the standard authentication password policy.
- If an admin user already exists, the script refuses to run unless `--force` is passed:
  ```bash
  npm --prefix backend run create-admin -- --force
  ```
- On success, the script prints only the created admin email.

### Email, Reminders & Live Queue (Socket.io)

- **Demo Login (`DEMO_MODE`)**: Set `DEMO_MODE=true` in `backend/.env` locally to enable the `"Try a Demo"` menu and `POST /api/v1/auth/demo-login` (`GET /api/v1/config/public` exposes `{ demoMode }`). **Never enable `DEMO_MODE` in production with real clinic or patient data.** Demo users (`isDemo: true`) use fictional data, cannot change passwords/emails or export data, never receive real emails/reminders, and demo admins cannot modify users or clinic settings. Restore demo appointments, leads, and tasks with `npm --prefix backend run reset-demo`.
- **Transactional Email (`smtp` or `brevo_api`)**: Controlled by `EMAIL_PROVIDER` (`smtp` default, or `brevo_api` over HTTPS using `BREVO_API_KEY` and `EMAIL_FROM`). In `development` and `test`, missing provider credentials fall back to printing emails to the server console; in `production`, either the full SMTP set (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`) or `BREVO_API_KEY` + `EMAIL_FROM` is required at startup. Startup logs `[email] config` and each attempt logs a sanitized `[email]` line without recipient addresses, tokens, passwords, or API keys. Templates (verification, password reset, staff set-password, booking confirmation, reschedule, cancellation, and reminders) HTML-escape dynamic values, include no tracking pixels or images, and retry up to 2 times with backoff.
- **Appointment Reminders (`node-cron`)**: When `REMINDERS_ENABLED=true` (and `NODE_ENV !== 'test'`), a scheduler runs every 5 minutes and atomically claims `booked` appointments for verified patients in the 24h (`23.5h–24.5h`) and 2h (`1.5h–2.5h`) windows (`reminder24SentAt` / `reminder2SentAt`), skipping appointments booked inside those windows. Each reminder sends an email and creates an in-app notification.
- **Live Queue (Socket.io)**: Attached to the HTTP server and authenticated with the in-memory JWT access token. Rooms: `user:{id}`, `doctor:{doctorId}`, and `clinic` (staff/admin). Emits non-PII `appointment.changed`, `queue.changed`, `notification.created`, and `doctor.presence` events post-commit. When the socket disconnects, the frontend automatically falls back to polling and displays a `"Reconnecting"` indicator in the top bar.

## Demo Login Accounts

For local development and testing, fictional accounts on the reserved domain `medconsults.example` are seeded. The password is set via `SEED_DEMO_PASSWORD` in your `backend/.env` file or generated randomly and printed once to the console during seed execution:

| Role | Login ID (Email) | Name | Description |
| --- | --- | --- | --- |
| Admin | `admin@medconsults.example` (`admin`) | Admin User | Full clinic administration, doctor approvals, and user controls |
| Staff | `staff@medconsults.example` (`staff`) | Pooja Sawant | Receptionist managing patient CRM records, walk-ins, and appointments |
| Doctor | `dr1@medconsults.example` (`dr1`) | Dr. Rajesh Kulkarni | Senior Cardiologist with active schedule |
| Doctor | `dr2@medconsults.example` (`dr2`) | Dr. Priya Nair | Consultant Dermatologist |
| Patient | `patient@medconsults.example` (`patient`) | Aarav Sharma | Registered patient with verified email address |

## Environment Variables

### Backend (backend/.env)

| Variable | Purpose |
| --- | --- |
| NODE_ENV | Runtime environment (development, test, production) |
| PORT | Port on which the Express server listens |
| MONGODB_URI | MongoDB connection string for development |
| MONGODB_URI_TEST | MongoDB connection string for automated testing |
| JWT_ACCESS_SECRET | Secret key for signing short-lived access tokens (minimum 32 characters) |
| JWT_ACCESS_EXPIRES_IN | Expiration duration for access tokens |
| JWT_REFRESH_EXPIRES_IN | Expiration duration for refresh tokens |
| CLIENT_URL | URL of the frontend application for redirection |
| CORS_ORIGINS | Comma-separated list of allowed origins for CORS |
| ADMIN_EMAIL | Email address for the one-time `create-admin` script |
| ADMIN_PASSWORD | Password for the one-time `create-admin` script (must meet password rules) |
| SMTP_HOST | SMTP server hostname (required in production; console fallback in development) |
| SMTP_PORT | SMTP server port (required in production; e.g. `587` or `465`) |
| SMTP_USER | SMTP authentication username (required in production) |
| SMTP_PASS | SMTP authentication password (required in production) |
| EMAIL_FROM | Sender address for transactional emails (required in production) |
| REMINDERS_ENABLED | Enable 5-minute `node-cron` appointment reminder scheduler (`true` or `false`, default `false`) |
| SETUP_TOKEN | Optional one-time token (32+ chars) enabling `/setup` when no admin exists |

### Frontend (frontend/.env)

| Variable | Purpose |
| --- | --- |
| VITE_API_URL | Base URL of the backend API (also accepts `VITE_API_BASE_URL`) |
| VITE_SOCKET_URL | Optional Socket.io server origin (defaults to `VITE_API_URL`) |

## Scripts

### Backend Scripts

| Script | Command | Purpose |
| --- | --- | --- |
| dev | tsx watch src/server.ts | Runs the development server with live reload |
| build | tsc | Compiles TypeScript into JavaScript in dist/ |
| start | node dist/server.js | Runs the compiled production server |
| test | vitest run | Executes automated API test suite (in-memory MongoDB) |
| test:atlas | vitest run tests/smoke.atlas.test.ts | Runs remote smoke tests against MongoDB Atlas test database |
| typecheck | tsc --noEmit | Validates TypeScript types across the backend |
| db:indexes | tsx scripts/syncIndexes.ts | Synchronizes MongoDB collection schema indexes |
| db:seed | tsx scripts/seed.ts | Seeds development database with fictional demo accounts |
| db:seed:reset | tsx scripts/seed.ts --reset | Resets and reseeds development collections (requires --confirm) |
| create-admin | tsx scripts/createAdmin.ts | Creates a verified, active admin user from ADMIN_EMAIL and ADMIN_PASSWORD |
| reset-demo | tsx scripts/resetDemo.ts | Restores demo appointments, leads, and tasks cleanly |

### Frontend Scripts

| Script | Command | Purpose |
| --- | --- | --- |
| dev | vite | Starts the Vite local development server |
| build | tsc -b && vite build | Compiles TypeScript and builds production bundle |
| preview | vite preview | Previews the production build locally |
| typecheck | tsc -b --noEmit | Validates TypeScript types across the frontend |
| lint | eslint . | Runs ESLint across frontend TypeScript and React hooks rules |
| test | vitest run | Runs all automated unit and integration tests |

## API Endpoints Overview

All endpoints are prefixed with `/api/v1` and return standard JSON response envelopes (`{ success: true, data: ... }`):

| Module | Method | Endpoint | Description | Access |
| --- | --- | --- | --- | --- |
| **Auth** | POST | `/auth/register` | Register new patient | Public |
| | POST | `/auth/register-doctor` | Register new doctor (pending approval) | Public |
| | POST | `/auth/verify-email` | Verify email token | Public |
| | POST | `/auth/resend-verification` | Resend verification email | Public |
| | POST | `/auth/login` | Authenticate with email/password (lockout after 5 fails) | Public |
| | POST | `/auth/refresh` | Rotate refresh token cookie | Public |
| | POST | `/auth/logout` | Invalidate refresh token session | Public |
| | POST | `/auth/forgot-password` | Request password reset token | Public |
| | POST | `/auth/reset-password` | Set new password with reset token | Public |
| **Users** | GET | `/users/me` | Fetch authenticated user profile | Authenticated |
| | PATCH | `/users/me` | Update name / phone | Authenticated |
| | POST | `/users/me/change-password` | Change user password | Authenticated |
| | GET | `/users` | List users with filtering and pagination | Admin |
| | POST | `/users/:id/block` | Block user account and revoke sessions | Admin |
| | POST | `/users/:id/unblock` | Unblock user account | Admin |
| | DELETE | `/users/:id` | Soft delete user account | Admin |
| **Doctors** | GET | `/doctors` | Public approved doctor directory | Public |
| | GET | `/doctors/:id` | Single approved doctor profile | Public |
| | GET | `/doctors/:id/slots` | Live free slot calculation (Asia/Kolkata) | Public |
| | GET | `/doctors/me` | Doctor own profile with availability | Doctor |
| | GET | `/doctors/me/patients` | Doctor assigned patients list (visit stats, no clinical notes) | Doctor |
| | PATCH | `/doctors/me` | Doctor update own profile and schedule | Doctor |
| | POST | `/doctors/me/online` | Toggle doctor real-time online status | Doctor |
| | POST | `/doctors/me/block-dates` | Block leaves or clinic closure dates | Doctor |
| | DELETE | `/doctors/me/block-dates` | Unblock previously blocked date | Doctor |
| | GET | `/doctors/admin/list` | List doctors with approval, specialty and `online` filters | Admin |
| | GET | `/doctors/admin/pending` | Pending doctor registrations | Admin |
| | POST | `/doctors/:id/approve` | Approve, or unblock a blocked doctor (optional audit reason) | Admin |
| | POST | `/doctors/:id/block` | Block doctor and revoke sessions (optional audit reason) | Admin |
| **Patients** | GET | `/patients/me` | Patient own CRM record | Patient |
| | GET | `/patients` | Search and filter patients | Staff, Admin |
| | POST | `/patients` | Create patient CRM record | Staff, Admin |
| | GET | `/patients/:id` | Patient details (enforces doctor ownership) | Doctor, Staff, Admin |
| | PATCH | `/patients/:id` | Update patient CRM details | Staff, Admin |
| | GET | `/patients/:id/timeline` | Interaction timeline (appointments, activities) | Doctor, Staff, Admin |
| | DELETE | `/patients/:id` | Soft delete patient record | Admin |
| **Leads** | GET | `/leads` | List leads with stage, source, owner filters | Staff, Admin |
| | GET | `/leads/board` | Kanban board grouped by pipeline stage | Staff, Admin |
| | POST | `/leads` | Create new CRM lead | Staff, Admin |
| | GET | `/leads/:id` | Lead details | Staff, Admin |
| | PATCH | `/leads/:id` | Update lead contact or owner | Staff, Admin |
| | POST | `/leads/:id/stage` | Move lead stage (requires reason for `lost`) | Staff, Admin |
| | POST | `/leads/:id/convert` | Convert lead to patient CRM record | Staff, Admin |
| | DELETE | `/leads/:id` | Soft delete lead | Admin |
| **Enquiries**| POST | `/public/enquiries` | Public website enquiry (honeypot + rate limit) | Public |
| **Appointments** | POST | `/appointments` | Book appointment slot (assigns token & code) | Patient, Staff, Admin |
| | GET | `/appointments` | List appointments (role scoped) | Authenticated |
| | GET | `/appointments/summary` | Daily appointment counts per status | Doctor, Staff, Admin |
| | POST | `/appointments/walk-in` | Register walk-in with next OPD token | Staff, Admin |
| | GET | `/appointments/:id` | Appointment details (reason omitted for admin) | Authenticated |
| | POST | `/appointments/:id/reschedule` | Reschedule appointment slot (> 2h window) | Patient, Staff, Admin |
| | POST | `/appointments/:id/cancel` | Cancel appointment and free slot (> 2h window) | Patient, Staff, Admin |
| | POST | `/appointments/:id/check-in` | Reception check-in on appointment day | Staff, Admin |
| | POST | `/appointments/:id/start` | Start consultation (enforces 1 at a time) | Doctor, Admin |
| | POST | `/appointments/:id/complete` | Complete active consultation | Doctor |
| | POST | `/appointments/:id/no-show` | Mark no-show after scheduled start | Doctor, Staff, Admin |
| **Queue** | GET | `/queue/today` | Today's OPD queue ordered with wait estimates | Doctor, Staff, Admin |
| **Settings** | GET | `/settings/public` | Public clinic information (hours, contact, address) | Public |
| | GET | `/settings` | Complete clinic configuration and scheduling limits | Admin |
| | PUT | `/settings` | Update clinic configuration (audit logged) | Admin |
| **Notes** | POST | `/notes` | Create note (clinical, shared, internal per role) | Doctor, Staff, Admin |
| | GET | `/notes` | List notes for patient (visibility scoped) | Authenticated |
| | GET | `/notes/mine` | Patient shortcut for shared consultation notes | Patient |
| | GET | `/notes/:id` | Note details (returns 404 if forbidden) | Authenticated |
| | PATCH | `/notes/:id` | Update draft note (author only) | Doctor, Staff, Admin |
| | POST | `/notes/:id/finalise` | Finalise and lock note permanently | Doctor, Staff, Admin |
| | DELETE | `/notes/:id` | Soft delete draft note (author only) | Doctor, Staff, Admin |
| **Tasks** | POST | `/tasks` | Create task (doctors self-assign only) | Doctor, Staff, Admin |
| | GET | `/tasks` | List tasks by tab (today, upcoming, overdue, completed) | Doctor, Staff, Admin |
| | GET | `/tasks/:id` | Task details | Doctor, Staff, Admin |
| | PATCH | `/tasks/:id` | Update task details | Doctor, Staff, Admin |
| | POST | `/tasks/:id/complete` | Complete task (logs activity) | Doctor, Staff, Admin |
| | POST | `/tasks/:id/reopen` | Reopen completed task (logs activity) | Doctor, Staff, Admin |
| | DELETE | `/tasks/:id` | Soft delete task | Doctor, Staff, Admin |
| **Notifications** | GET | `/notifications` | List user notifications with unreadCount | Authenticated |
| | PATCH | `/notifications/:id/read` | Mark notification as read | Authenticated |
| | POST | `/notifications/read-all` | Mark all notifications as read | Authenticated |
| | DELETE | `/notifications/:id` | Delete own notification | Authenticated |
| **Reports** | GET | `/reports/summary` | Period summary with comparative delta (leads, appointments) | Staff, Admin |
| | GET | `/reports/leads-by-source` | Leads distribution by acquisition source | Staff, Admin |
| | GET | `/reports/funnel` | Leads counts grouped by pipeline stage | Staff, Admin |
| | GET | `/reports/leads-over-time` | Temporal lead aggregation by day/week (Asia/Kolkata) | Admin |
| | GET | `/reports/doctor-workload` | Appointments, completions, and fee totals per doctor | Admin |
| | GET | `/reports/no-shows` | No-show distribution across doctors and sources | Admin |
| | GET | `/reports/top-staff` | Staff activity counts for CRM operations | Admin |
| | GET | `/reports/my-summary` | Doctor personal metrics and average consultation duration | Doctor |
| | GET | `/reports/export.csv` | Stream sanitized CSV (formula injection safe) | Admin |
| **Audit Logs** | GET | `/audit-logs` | Query administrative and security audit trail | Admin |

## Testing

Backend integration tests are executed using Vitest and Supertest. All tests run against the dedicated test database (medconsults_crm_test) and clean up after execution. Tests never connect to or modify development data.

## Security Notes

- Secrets, credentials, and private keys reside exclusively in environment files (.env) and are excluded from version control by .gitignore.
- All patient, practitioner, appointment, and contact data used in this project is strictly fictional demo data.

## Screenshots

Add application screenshots here after capturing your deployment views:

- Public Home & Doctor Discovery: _(add screenshot)_
- Patient Portal & Digital OPD Pass: _(add screenshot)_
- Reception Staff Desk & Leads Pipeline: _(add screenshot)_
- Doctor Live Queue & Consultation Notes: _(add screenshot)_
- Admin Console & Audit Log: _(add screenshot)_

## Portfolio Demo Disclaimer

MedConsults CRM is a software engineering portfolio demonstration using purely fictional data. It does not provide medical advice, clinical diagnosis, or treatment, and is not intended for real clinical use. Never enable `DEMO_MODE` in a production environment containing real patient or clinic records.

## Documentation

For full product requirements, data models, business rules, and API specifications, refer to:
- [docs/PROJECT_SPEC.md](docs/PROJECT_SPEC.md) - Product specifications, business rules, and requirements
- [docs/API.md](docs/API.md) - REST API endpoint contracts and specifications
- [docs/FRONTEND.md](docs/FRONTEND.md) - Frontend architecture, tokens, and component guidelines
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) - MongoDB Atlas, Render, and Vercel deployment guide
- [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md) - Phase progression, technical decisions, and operational status
- [docs/OPTIONAL_FEATURES.md](docs/OPTIONAL_FEATURES.md) - Deferred nice-to-have features and out-of-scope backlog

## Roadmap

- [x] Phase 0: Repository, git initialization, environment setup
- [x] Phase 1: Backend skeleton, configuration, database connection, health endpoints, tests
- [x] Phase 2: MongoDB schemas, models, and indexing
- [x] Phase 3: Authentication, role verification, email validation, account lockout
- [x] Phase 4: Core modules (doctors, patients, leads, appointments, OPD queue)
- [x] Phase 5: Secondary modules (notes, tasks, activities, notifications, reports, settings, audit log)
- [x] Phase 6: Frontend design tokens, layout shell, routing, authentication state, 3D hero scene
- [x] Phase 7: Role-specific screen implementations (Patient, Staff, Doctor and Admin portals complete)
- [x] Phase 8: Live OPD queue via Socket.io and automated reminder service (`node-cron`)
- [x] Phase 9: Accessibility review, SEO, legal pages, demo hardening, deployment readiness
- [ ] Phase 10: Production deployment and end-to-end verification
