# MedConsults CRM Frontend Architecture & Design System

## 1. Overview & Stack

The MedConsults CRM frontend is a React 19 single-page application built with Vite and TypeScript in strict mode. It implements a clinical prestige aesthetic designed for modern specialist healthcare consultations, featuring strict role-based access control across four portals (patient, doctor, reception staff, admin).

### Stack Components:
- **Framework & Runtime**: React `^19.3.1`, React DOM `^19.3.1`
- **Build Tool**: Vite `^8.3.8` with Rolldown/esbuild optimizations
- **Styling**: Tailwind CSS `^4.3.5` with CSS-native `@theme` token definitions
- **Typography & Icons**: `@fontsource/plus-jakarta-sans`, `@fontsource/inter`, `@fontsource/newsreader`, `material-symbols` (all local via npm for full offline operation)
- **Routing**: `react-router-dom` `^7.18.5` with route-level code splitting (`React.lazy`)
- **State & Server Cache**: `@tanstack/react-query` `^5.108.1`
- **HTTP Client**: `axios` `^1.21.1` with single-flight token refresh interceptor
- **Forms & Validation**: `react-hook-form` `^7.92.0` with `@hookform/resolvers` and `zod` `^4.6.7`
- **Security & Sanitization**: `dompurify` `^3.4.18`
- **QR Code Generation**: `qrcode` `^1.5.4` (client-side inline SVG generation strictly from appointmentCode)
- **Image Optimization**: `sharp` `^0.35.5` (pipeline script converting source assets to WebP with stripped metadata)
- **Testing**: `vitest` `^5.1.1`, `jsdom` `^31.0.1`, `@testing-library/react` `^16.3.3`, `@testing-library/user-event` `^14.6.13`, `@testing-library/jest-dom` `^8.0.0`, `axios-mock-adapter` `^2.1.0`

---

## 2. Directory Structure

```text
frontend/
├── src/
│   ├── auth/
│   │   ├── AuthContext.tsx         # AuthProvider, useAuth hook, login/logout dispatchers
│   │   ├── RequireAuth.tsx         # Route protection with email verification & doctor pending approval notices
│   │   ├── RequireRole.tsx         # Strict role authorization guard
│   │   ├── tokenStore.ts           # In-memory access token storage (NO localStorage/sessionStorage)
│   │   └── __tests__/              # Auth unit tests (tokenStore, RequireAuth, RequireRole)
│   ├── components/
│   │   ├── PortalPlaceholder.tsx   # Reusable titled placeholder for unbuilt phase 7 modules
│   │   └── ui/                     # Accessible UI component library
│   │       ├── Avatar.tsx          # Name initials / profile picture
│   │       ├── Badge.tsx           # Status chips with pulsing indicators
│   │       ├── Button.tsx          # Primary gradient, secondary teal, ghost, outline, loading
│   │       ├── Card.tsx            # White / elevated clinical surfaces with subtle shadows
│   │       ├── Checkbox.tsx        # Accessible custom styled checkbox
│   │       ├── ConfirmModal.tsx    # Accessible confirmation dialog for destructive actions
│   │       ├── EmptyState.tsx      # Empty dataset presentation
│   │       ├── FormField.tsx       # Label, error text, hint, required marker
│   │       ├── Icon.tsx            # Material Symbols accessible icon wrapper
│   │       ├── Input.tsx           # Text, email, password input with icon slots
│   │       ├── Modal.tsx           # Accessible dialog with escape listener and focus trap
│   │       ├── PageHeader.tsx      # Section heading, breadcrumbs, action slots
│   │       ├── Pagination.tsx      # Accessible page number navigation
│   │       ├── RowActions.tsx      # Primary action button + accessible More dropdown menu
│   │       ├── Select.tsx          # Select dropdown
│   │       ├── Skeleton.tsx        # Pulse animation loading skeletons
│   │       ├── Spinner.tsx         # SVG loading indicator
│   │       ├── StatCard.tsx        # Metric display with trend indicator
│   │       ├── StatusChip.tsx      # Dot + label tokenized status chip with pulse support
│   │       ├── Table.tsx           # Table, Header, Body, Row, Head, Cell
│   │       ├── Tabs.tsx            # Pill & Line variant tab navigation
│   │       ├── Textarea.tsx        # Multiline text control
│   │       ├── Toast.tsx           # ToastProvider, useToast hook, floating notifications
│   │       └── index.ts            # Component barrel export
│   ├── layouts/
│   │   ├── AuthLayout.tsx          # Centered card with ambient clinical glow
│   │   ├── PortalLayout.tsx        # Sidebar + top bar with mobile drawer
│   │   └── PublicLayout.tsx        # Clinic header navigation and footer
│   ├── lib/
│   │   ├── api.ts                  # Axios client, refreshClient, 401 single-flight interceptor
│   │   ├── env.ts                  # Zod validated client environment variables
│   │   ├── labels.ts               # Single source of truth enum-to-label formatters (sentence case)
│   │   ├── sanitize.ts             # DOMPurify HTML sanitization wrapper
│   │   └── __tests__/              # Interceptor and single-flight refresh tests
│   ├── pages/
│   │   ├── admin/                  # Admin portal views
│   │   ├── auth/                   # SignIn, SignUp, CheckEmail, VerifyEmail, Forgot/Reset Password
│   │   │   └── __tests__/          # Vitest testing library tests for all auth pages
│   │   ├── doctor/                 # Doctor portal views
│   │   ├── error/                  # NotFoundPage (404), ErrorBoundary
│   │   ├── patient/                # Patient portal views
│   │   ├── public/                 # HomePage
│   │   └── staff/                  # Reception CRM portal views
│   ├── routes/
│   │   └── index.tsx               # Lazy-loaded route map across all 4 portals
│   ├── test/
│   │   └── setup.ts                # Vitest test setup and jest-dom matchers
│   ├── types/
│   │   └── index.ts                # Shared TypeScript types for API payloads & entities
│   ├── App.tsx                     # Root App component with providers
│   ├── index.css                   # Design tokens, fonts, Tailwind v4 @theme
│   └── main.tsx                    # React DOM entrypoint
├── package.json
├── tsconfig.json
├── tsconfig.app.json
├── tsconfig.node.json
└── vite.config.ts                  # Vite & Vitest configuration with production console drop
```

---

## 3. Design Tokens (Clinical Prestige)

Design tokens are mapped directly from `docs/design-reference/clinical_prestige/DESIGN.md` into the Tailwind CSS v4 `@theme` block in `src/index.css`. No component hardcodes raw hex values.

### Palette:
- **Primary Navy Base (`#0B1F3A` / `var(--color-primary-container)`)**: Anchors sidebars, headers, and footer framing.
- **Secondary Clinical Teal (`#006972` / `var(--color-secondary)`)**: Interactive markers, verified badges, metadata tags.
- **Primary Action Gradient (`#0050FF` to `#00D6FF`)**: Applied to high-intent primary CTA buttons (`.bg-primary-gradient`).
- **Surface Canvas (`#F7FAFD` / `var(--color-surface)`)**: Cool porcelain-slate background.
- **Card Surfaces (`#FFFFFF` / `var(--color-surface-container-lowest)`)**: Optical white cards with hairline borders (`#E2E8F0`).
- **Typographic Scale**: Headings set in **Plus Jakarta Sans** with tight tracking (`-0.02em` to `-0.03em`); body and interface elements in **Inter**; editorial accents in **Newsreader Italic**.

### Elevation & Shadows:
- `shadow-clinical-card`: `0 4px 6px -1px rgba(11, 31, 58, 0.03), 0 12px 24px -4px rgba(11, 31, 58, 0.06)`
- `shadow-clinical-elevated`: `0 12px 36px -6px rgba(11, 31, 58, 0.08), 0 4px 12px -2px rgba(11, 31, 58, 0.04)`
- `shadow-clinical-glow`: `0 4px 14px rgba(0, 80, 255, 0.25)`

### Portal Shell Spacing Tokens & Glass Sidebar:
- **Spacing Grid**: Strict 8px modular scale (`p-6 xl:p-8`, `gap-6`, `p-5`).
- **Sidebar Dimensions**: Desktop expanded `264px` (`w-[264px]`), collapsed icon rail `72px` (`w-[72px]`).
- **Glass Aesthetics**: Deep teal token `--color-primary: #0D3B3E` with `backdrop-blur-[16px]`, `border-r border-white/10`, and inner specular highlight `shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12)]`. Solid fallback (`supports-[not(backdrop-filter)]:bg-primary`) ensures resilience across legacy environments.
- **Section Structure**: Small uppercase labels (`WORKSPACE`, `PEOPLE`, `INBOX`), flexible spacer, live "Clinic Now" glass metric card, and bottom pinned items (Reports + User Card with Sign out).
- **Calm Top Bar**: Minimalist header showing page title/breadcrumb and clinic name "Bandra West Clinic" (no artificial "Live" indicators, no duplicate bells or sign-out buttons).
- **Mobile Drawer**: Slide-out drawer on `< 1024px` preserving identical section hierarchy.

---

## 4. Authentication & Security Architecture

### In-Memory Access Token (`src/auth/tokenStore.ts`)
- **Zero Web Storage**: Access tokens are **never** persisted to `localStorage`, `sessionStorage`, or client-accessible cookies. Tokens live strictly in a closure-scoped in-memory variable.
- **Subscriber Pattern**: Components and interceptors can subscribe to token changes. Clearing or rotating the token notifies all listeners synchronously.

### Single-Flight Refresh on 401 (`src/lib/api.ts`)
- On HTTP `401` with error code `TOKEN_EXPIRED`, the response interceptor pauses outgoing traffic.
- If a refresh request is already in-flight (`isRefreshing: true`), subsequent requests append their promise resolver to a FIFO queue (`failedQueue`).
- The refresh is dispatched via `refreshClient` (an isolated Axios instance without request interceptors) to `POST /api/v1/auth/refresh`.
- Browser sends the HttpOnly, SameSite=Strict cookie with `withCredentials: true`.
- On success: updates `tokenStore`, flushes the queued promises with the new token, and retries the original request.
- On failure: flushes the queue with error, clears `tokenStore`, and redirects the user to `/sign-in`.
- **Loop Prevention**: Every request config is marked with `_retry: true` so failed retries never trigger recursive refresh cascades.

### Session Restoration
- On app initialization (`AuthProvider`), the application issues a silent `POST /auth/refresh`. If a valid 7-day refresh cookie is present, the session is seamlessly restored in memory without user re-entry, followed by `GET /users/me` to hydrate the user profile.

---

## 5. Route Protection & Portal Roles

| Portal | Base Route | Allowed Role | Key Views |
| :--- | :--- | :--- | :--- |
| **Public Site** | `/` | All / Public | Home, Find Doctors (`/doctors`), Privacy (`/privacy`), Terms (`/terms`) |
| **Authentication** | `/sign-in` | Public | Sign In, Clinic Team Sign In (`/team/sign-in`), Doctor Application (`/join-as-doctor`), Sign Up, Verify, Reset |
| **Patient** | `/patient` | `patient` | Overview, Appointments, OPD Passes, Notes, Profile |
| **Doctor** | `/doctor` | `doctor` | Overview, Calendar, Patients, Availability, Notes, Profile |
| **Staff** | `/staff` | `staff`, `admin` | Overview, Leads, Patients, Appointments, Tasks, Reports |
| **Admin** | `/admin` | `admin` | Overview, Doctor approvals, Appointments, Doctors, Users, Reports, Settings, Audit log |

- Unauthenticated users attempting to access protected routes are redirected to `/sign-in` with their original URL preserved in `location.state.from`.
- Authenticated users attempting to access routes outside their assigned role are redirected to their own role's home view.
- Unverified patient accounts display an amber notification banner pointing to `/check-email` rather than causing an application crash.
- Pending doctor accounts display a credential verification notice banner.

---

## 6. Public Landing & Navigation Architecture

### Public Layout (`src/layouts/PublicLayout.tsx`)
- **Sticky Clinical Header**: Dark navy base (`#0B1F3A`) with subtle blur and safe-area inset preservation on mobile devices.
- **Navigation Controls**: Clean WCAG AA compliant navigation links (Find Doctors, Specialties, How it works, Contact). "Doctor Portal" and "Admin Login" are excluded from public navigation.
- **Dynamic Auth Actions**: When signed out, displays high-contrast "Sign in" and primary gradient "Book appointment" buttons alongside an optional "Try a Demo" menu (when `demoEnabled` is true). When signed in, transitions to an accessible Avatar dropdown displaying user name, role badge, "Go to dashboard", and "Sign out".
- **Mobile Drawer**: Slide-in sheet accessible on mobile viewports (<640px) providing full access to search links, demo accounts, and session controls.
- **Footer**: Comprehensive navigation with patient services, portal links, doctor onboarding links, operating hours, clinic address, and demo disclaimer.

### Home Page (`src/pages/public/HomePage.tsx`)
- **Layered 3D Hero Scene (`ParallaxScene`)**:
  - Eyebrow pill: "Bandra West Clinic - Accepting appointments" with pulsing indicator (respects `prefers-reduced-motion`).
  - Headline: "Healthcare, made simpler." on line 1, and "Care that connects." on line 2 in Newsreader italic accent (`#3FA396`, meeting WCAG AA 3:1 contrast for large typography).
  - Search widget: Specialty dropdown + Doctor name/condition input + "Find Doctors" button (no location field).
  - Layered depth scene: Ambient mint radial glow layer behind, cutout clinician photography standing on glow, and a floating `QueuePass` card overlapping the lower-left corner with subtle decorative glass ring and clinical cross accents.
  - Mouse-driven 3D parallax without animation libraries: normalized mouse tracking, LERP smoothing via `requestAnimationFrame`, tilt $\le 6^\circ$, translation $\le 8\text{px}$ on photo, counter-shift $\sim 10\text{px}$ on glow, and $\sim 18\text{px}$ offset on queue pass.
  - Accessibility & performance: completely disabled when `prefers-reduced-motion: reduce` is detected; falls back to gentle idle float on touch devices `(hover: none) or (pointer: coarse)`; loop pauses when tab is hidden (`visibilitychange`) or off-screen (`IntersectionObserver`).
- **Reusable QueuePass Component (`src/components/QueuePass`)**:
  - Encapsulates token number, appointmentCode, doctor name, clinical specialty, consultation room, timestamp, estimated wait, status, and optional "Pay at clinic" badge.
  - Client-side inline SVG QR code rendered strictly from `appointmentCode` using the `qrcode` library (no patient personal data encoded).
  - Dual variants: `live` for actual booking confirmations and patient dashboard, and `sample` for promotional and hero mockups (with visible "Sample pass" badge and accessible text alternatives).
- **Four-Point Trust Strip**: Highlights zero advance fees, confirmed slot locking, digital queue pass, and physical in-clinic care. Strips all unbuilt compliance claims.
- **Featured Doctors Matrix**: Dynamically queries approved doctors from `/api/v1/doctors` titled "Doctors available this week", complete with initials avatars, loading skeletons, empty state, and retryable error state.
- **Specialty Grid**: 8 core specialties (Cardiology, Dermatology, Orthopedics, Pediatrics, General Medicine, Gynecology, ENT, Neurology) linked to specialist filtering.
- **How It Works**: 4-step clear workflow (Choose a doctor, Pick a slot, Get your queue pass, Visit and pay at clinic) with circular illustrative medical photography thumbnails and optional sequential drawing connectors.
- **Clinic Facility Card**: Dynamic display of address, phone, and operating hours backed by `/api/v1/settings/public`.

### Dedicated Role Entry Points
- `/sign-in`: Shared login entry point for patients, doctors, and staff with direct links to create a patient profile, apply as a doctor, or open clinic team sign in.
- `/team/sign-in`: Dedicated reception staff and administrator gateway explicitly stating that team credentials are administrative-provisioned.
- `/join-as-doctor`: Comprehensive onboarding form capturing credentials, registration number, qualifications, fee, and room preferences, resulting in a pending approval confirmation screen.
- `/set-password`: Adaptable password establishment view for newly provisioned staff links.

---

## 7. Patient Journey & Discovery Architecture

### 1. Doctor Discovery (`src/pages/public/DoctorsPage.tsx`)
- **Route**: `/doctors`
- **Search & Debounce**: 300ms debounced text input querying doctor names and clinical conditions against `/api/v1/doctors?q=...`.
- **Specialty Filter Chips**: 8 specialties (Cardiology, Dermatology, Orthopedics, Pediatrics, General Medicine, Gynecology, ENT, Neurology) alongside "All Specialties".
- **Available Today Filter**: Toggle switch filtering clinicians holding active OPD sessions for the current Asia/Kolkata date.
- **Bi-directional URL Synchronization**: All filters (`q`, `specialty`, `availableToday`, `page`) stay synchronized with browser query parameters, preserving sharable filter states and back/forward navigation.
- **Doctor Cards**: Initials avatar fallback with emerald/teal gradients, full name, clinical specialty, qualifications array, years of experience, spoken languages, consultation fee formatted in Indian Rupees (₹), online availability badge, and direct "View profile" and "Book" actions.
- **State Handling**: Shimmer skeletons during initial fetch, designed empty state with "Clear all filters" CTA, and a retryable error boundary when network or server errors occur.

### 2. Doctor Profile & In-Clinic Booking (`src/pages/public/DoctorProfilePage.tsx`)
- **Route**: `/doctors/:id`
- **Clinician Dossier**: Header with initials avatar, specialty, qualifications, experience, languages, room number, standard consultation fee, and professional biography.
- **Sticky Booking Panel**: Fixed on desktop right column (`sticky top-24`); responsive placement below clinician dossier on mobile viewports (<1024px).
- **Date Strip & Picker**: 14-day horizontal scroll strip with day name and date number, plus an integrated HTML5 date picker allowing selections up to 30 days ahead. Gracefully handles 400 responses for dates beyond the 30-day scheduling horizon.
- **Slot Grouping**: Retrieves available slots via `GET /api/v1/doctors/:id/slots?date=...` and automatically segregates slots into:
  - Morning (before 12:00 PM)
  - Afternoon (12:00 PM to 4:00 PM)
  - Evening (after 4:00 PM)
  Unavailable days or fully booked slots render an informative empty state.
- **Visit Reason**: 120-character input field with live character counter (`length/120`).
- **Conflict Handling (409)**: When a slot is booked by another patient concurrently, displays an explicit conflict alert, reloads current slot availability from the backend, and preserves the patient's entered consultation reason so they can immediately select an alternate slot without re-typing.
- **Auth & Role Guards**:
  - Unauthenticated users clicking booking are routed to `/sign-in` with doctor ID, date, slot, and reason persisted in navigation state (`location.state`), automatically returning them to their chosen booking state upon login.
  - Non-patient accounts (doctor, staff, admin) see an informational notice that in-clinic online booking is reserved for patients and staff should use reception CRM booking.
  - Unverified patient accounts display an email verification banner with a 1-click resend button, keeping the booking confirm action disabled until verified.
- **404 Guard**: Unapproved or non-existent doctor profiles render a friendly, branded 404 screen.

### 3. Booking Confirmed & Digital OPD Queue Pass (`src/pages/patient/BookingConfirmedPage.tsx`)
- **Route**: `/appointments/:id/confirmed`
- **Ownership Security**: Verifies appointment belongs strictly to the authenticated patient; unauthorized attempts render a 404 to prevent resource enumeration.
- **Live QueuePass**: Renders the patient's daily token number (`Token #...`), alphanumeric appointment code (`APT-...`), client-side SVG QR code, treating clinician, specialty, room number, scheduled date/time, and prominent "Pay at clinic" badge.
- **Wait Time Notice**: Clarifies that "Estimated wait is shown on the day" and confirms that an email notification has been dispatched.
- **Browser Actions**:
  - **Add to Calendar**: Generates and downloads a standard RFC 5545 `.ics` file directly in the browser with clinic address, doctor name, and consultation schedule.
  - **Print Pass**: Triggers browser print preview with a dedicated print stylesheet (`@media print`) hiding global headers, sidebars, and action buttons to produce a clean physical slip.
  - **Reschedule & Cancel Links**: Direct links to manage the appointment within the cancellation policy window.

### 4. Patient Portal (`src/pages/patient/`)
- **Overview (`/patient`)**:
  - Time-aware greeting ("Good morning / afternoon / evening, [Name]").
  - Active Next Appointment Card featuring the full live QueuePass.
  - Upcoming appointments list with live status indicators.
  - Recent consultations table with access to finalised, shared clinical notes.
  - Patient Profile Summary card displaying `patientCode`, verified email status, date of birth, and gender hydrated from `GET /api/v1/patients/me`.
  - Unverified email alert banner with instant resend action.
  - Zero unbuilt compliance or telemetry widgets (no ABHA, medication plans, or tele-consultation).
- **Appointments (`/patient/appointments`)**:
  - Tabbed filtering: Upcoming, Past, Cancelled.
  - Row items displaying doctor, specialty, room, appointment code, token, date, time, and status badge.
  - Cancel flow with confirmation modal and optional reason, strictly presenting backend error messages when within the 2-hour cutoff window.
  - Reschedule modal reusing the 14-day date strip and slot grouping.
- **Digital Passes (`/patient/opd-passes` & `/patient/passes`)**: Grid of active upcoming appointments with full visual passes and calendar export.
- **Consultation Notes (`/patient/notes`)**: Read-only timeline of finalised, patient-shared notes (`GET /api/v1/notes/mine`).
- **Profile Management (`/patient/profile`)**: Update name and phone number (`PATCH /api/v1/users/me`), view email verification state with resend button, and read demographic metadata.

### 5. Unified Notifications System (`src/components/notifications/NotificationBell.tsx`)
- **Top Bar Bell**: Sticky bell icon in `PortalLayout` header rendering an unread counter badge.
- **Interactive Dropdown**: Latest notification items, relative timestamps (e.g. "2 hours ago"), single-item mark as read, and "Mark all as read".
- **Visibility-Aware Polling**: Polls `GET /api/v1/notifications` every 60 seconds; automatically pauses polling when the browser tab is hidden (`document.visibilityState === 'hidden'`) and resumes immediately when the tab is focused.
- **Full Notifications Center (`/notifications`)**: Dedicated page with All, Unread, and Read status tabs, paginated listing, and bulk mark as read. Reused across all 4 portal roles.

---

## 8. Staff (Reception) CRM Portal (`src/pages/staff/`)

The Staff Portal provides reception and front-desk personnel with an operational interface for patient intake, queue coordination, lead management, and follow-up task tracking. Clinical notes and doctor diagnoses are strictly isolated and never rendered in staff views.

### 1. Reception Desk Overview (`src/pages/staff/StaffOverviewPage.tsx`)
- **Route**: `/staff`
- **Stat Cards**: 4 KPI cards (New Leads Today, Appointments Today, Walk-ins Waiting, Follow-ups Due).
- **Daily Appointments Roster**: Chronological roster displaying scheduled time, patient name, doctor, token number, status chip, and fast check-in action.
- **Online Clinicians Card**: Live clinician availability indicators with green status pings hydrated from `GET /api/v1/doctors`.
- **My Tasks Today**: Interactive front-desk checklist supporting optimistic completion and reopening.
- **Recent Leads Strip**: Displays inbound inquiries with source channel badges (website, phone, walk-in, etc.).
- **Quick Desk Modals**: Header shortcuts for "Register Walk-in" and "New Lead".
- **Visibility-Aware Polling**: Automatically polls `GET /api/v1/appointments/summary` every 30 seconds only while the tab is active (`visibilitychange` listener).

### 2. Leads Pipeline (`src/pages/staff/StaffLeadsPage.tsx`)
- **Route**: `/staff/leads`
- **7-Stage Kanban Board**: Visual columns for `new`, `contacted`, `consultation_booked`, `consulted`, `follow_up`, `closed`, and `lost` hydrated from `GET /api/v1/leads/board`.
- **Accessible Interactions**: Native HTML5 drag-and-drop combined with a touch- and keyboard-accessible "Move to" stage dropdown on every card.
- **Optimistic Stage Updates**: Instant UI state transitions with automated rollback and toast alert on API failure.
- **Lost Reason Modal**: Enforces mandatory `lostReason` text when moving any lead to the `lost` stage.
- **Board/List Toggle**: Switch between visual Kanban cards and a paginated table view with search and source filters.
- **Lead Intake Modal (`NewLeadModal.tsx`)**: Captures prospective patient details with an explicit consent-only WhatsApp updates checkbox (helper text: "Consent is recorded for clinic records. No automated WhatsApp messages are sent.").
- **Lead Detail Drawer**: Slide-over drawer displaying lead metadata, activity history, task creation, and 1-click "Convert to Patient" (`POST /api/v1/leads/:id/convert`) handling 409 conflict and linking to existing records.

### 3. Patient Directory & Patient 360 (`src/pages/staff/StaffPatientsPage.tsx` & `Patient360Page.tsx`)
- **Routes**: `/staff/patients` and `/staff/patients/:id`
- **Patient Directory**: Paginated searchable table (name, phone, email, patient code) with status filtering and new patient registration.
- **Patient 360 Dossier**: Patient header displaying demographics, `patientCode` badge, status chip, and quick actions ("Book Appointment", "Add Note", "Add Task", "Edit Details").
- **Dossier Tabs**:
  - **Overview**: Past and upcoming appointments, next follow-up task, and vertical activity timeline.
  - **Appointments**: Full visit history with status chips and pass view.
  - **Internal Notes**: Restricted internal administrative notes only. Staff can create administrative notes (`visibility: internal`); doctor clinical notes and diagnoses are strictly excluded.
  - **Tasks**: Patient-specific follow-up tasks and callback reminders.
  - **Activity**: Audit trail of intake, conversions, and booking events.
- **Desk Appointment Booking**: In-modal clinician picker with online indicators, 14-day date selector, grouped time slots, 120-character reason counter, and digital queue pass presentation upon confirmation.

### 4. Appointments Roster & Fast-Track Check-In (`src/pages/staff/StaffAppointmentsPage.tsx`)
- **Route**: `/staff/appointments`
- **Day Navigation**: Today, Previous, Next controls and date picker.
- **State Machine Row Actions**: Strict action gating (`booked` -> Check In, Reschedule, Cancel; `checked_in` -> No-show, Cancel).
- **Fast-Track Barcode Scanner Station**: Autofocus-friendly code input supporting handheld 2D barcode scanners and manual typing (`GET /api/v1/appointments/by-code/:code` lookup -> verification card -> `POST /api/v1/appointments/check-in-by-code`).
- **Desk Walk-In Modal (`WalkInModal.tsx`)**: Search existing patient or register new patient, select clinician, and issue a sequential daily token with an instant printable token slip format.

### 5. Staff Tasks & Follow-ups (`src/pages/staff/StaffTasksPage.tsx`)
- **Route**: `/staff/tasks`
- **Task Tabs**: Today, Upcoming, Overdue, and Completed.
- **Optimistic Task Completion**: Instant checkbox toggle with background API sync.
- **Task Management**: Create follow-up tasks, assign priority badges, and link to patients or leads.

### 6. Performance Reports (`src/pages/staff/StaffReportsPage.tsx`)
- **Route**: `/staff/reports`
- **Summary Metrics**: 5 StatCards with comparative percentage deltas against the previous period.
- **Leads by Source**: Scaled horizontal bar chart paired with an accessible text data table.
- **Conversion Funnel**: Visual stage-by-stage funnel drop-off chart with tabular fallback.
- **Date Range Picker**: Quick presets (7, 30, 90 days) with strict 366-day maximum range guard.

### 7. Staff Clinicians Directory (`src/pages/staff/StaffDoctorsPage.tsx`)
- **Route**: `/staff/doctors`
- **Interactive StatCards**: 4 top StatCards (`Total Specialists`, `Online Now`, `On Duty Today`, `Off Duty`) function as active filter triggers with accessible `aria-pressed` states and active token styling.
- **View Mode Switcher**: Seamless toggle between **Board View** (responsive card grid with clinician credentials, phone, email, room, fee, and shift) and **List View** (accessible clinical table with avatar, status chips, and direct links). Board view is active by default.
- **Fast 3s Live Polling**: Automatically refetches `GET /api/v1/doctors/directory` every 3 seconds while the tab is active, ensuring immediate presence status synchronization when doctors toggle online or offline.
- **Search & Specialty Filters**: In-memory text search across clinician names and room numbers, plus dedicated specialty dropdown.


---

## 9. Doctor Portal (`src/pages/doctor/`)

The Doctor Portal provides clinicians with a clinical workspace for consultation queue management, weekly timetable scheduling, personal clinical tasks, patient directory, and professional profile management.

### 1. Doctor Overview & Live Queue (`src/pages/doctor/DoctorOverviewPage.tsx`)
- **Route**: `/doctor`
- **Stat Cards**: Today's Patients, Waiting, In Consultation, and Completed today.
- **OPD Queue Coordination**:
  - Main consultation block hydrated from `GET /api/v1/queue/today?doctorId=...`.
  - Polled every 15 seconds only while document is visible (`visibilitychange` listener).
  - **Now Serving**: Prominent consultation card with patient name, token number, start time, reason, and "Complete" button (`POST /api/v1/appointments/:id/complete`).
  - **Waiting Queue**: Sequentially sorted by token number ascending with estimated wait times (`apt.estimatedWaitMinutes`).
  - **State Machine Enforcement**: "Call in" (`POST /api/v1/appointments/:id/start`) is proactively disabled when an active consultation is in progress, displaying clear guidance ("Complete current consultation before calling the next patient") and graceful 409 handling.
  - **No-Show Timing Guard**: "Mark no-show" (`POST /api/v1/appointments/:id/no-show`) is enabled only after the scheduled slot start time has passed.
  - **Not-Arrived (Booked)**: Muted section for booked patients awaiting arrival.
  - **Cancelled & No-Show Accordion**: Expandable toggle preserving queue clarity.
- **My Statistics**: Tabbed performance metrics (7, 30, and 90 day ranges) hydrated from `GET /api/v1/reports/my-summary` showing consultations, average turnaround duration, completion rate, and no-show percentage.
- **Online / Offline Toggle & Heartbeat**: Header toggle button calling `PATCH /api/v1/doctors/me/online` paired with automated 60-second heartbeat pings (`POST /api/v1/doctors/me/heartbeat`) while visible.

### 2. Appointments Calendar (`src/pages/doctor/DoctorCalendarPage.tsx`)
- **Route**: `/doctor/calendar`
- **Views**: Week (default), Day, Month, and Agenda list.
- **Visual Timetable**: Shaded working hours derived from doctor's availability, marked blocked leave dates, today marker, and status tokens with text labels.
- **Appointment Detail Drawer**: Accessible slide-out `Drawer` displaying patient name, age, reason, token, appointmentCode, scheduled slot, and allowed state machine actions.

### 3. Availability & Leave Manager (`src/pages/doctor/DoctorAvailabilityPage.tsx`)
- **Route**: `/doctor/availability`
- **Slot Length**: Configurable duration selector (10, 15, 20, 30 minutes).
- **Weekly Schedule Editor**: Monday through Sunday active toggles, multiple daily sessions with add/remove, and "Copy day to other days" modal.
- **Planned Leave Manager**: Add/remove blocked dates with reason tags and confirmation dialog.
- **Client Overlap Validation**: Prohibits overlapping sessions or end time <= start time.
- **Interactive Slot Preview**: Real-time generation of bookable slots for any selected preview date.
- **Unsaved Changes Guard**: Dirty state detection and `beforeunload` browser warnings.
- **Save Action**: Persisted via `PUT /api/v1/doctors/me/availability` with API error banners.

### 4. Doctor Tasks (`src/pages/doctor/DoctorTasksPage.tsx`)
- **Route**: `/doctor/tasks`
- **Tabs**: Today, Upcoming, Overdue, Completed with tab count badges.
- **Doctor Scoping**: Assignee is fixed to the logged-in doctor. Task creation requires selecting a patient under the doctor's care (`GET /api/v1/doctors/me/patients`).
- **Actions**: Optimistic checkbox complete/reopen, edit modal, delete with `ConfirmModal`.

### 5. Doctor Profile (`src/pages/doctor/DoctorProfilePage.tsx`)
- **Route**: `/doctor/profile`
- **Editable Credentials**: Bio, qualifications (tags), languages (tags), consultation fee (₹ INR), clinic room (`PATCH /api/v1/doctors/me`), name and phone (`PATCH /api/v1/users/me`).
- **Read-Only Verification**: Specialty, state medical council registration number, and approval status chip.

### 6. Assigned Patients & Patient Workspace (`src/pages/doctor/DoctorPatientsPage.tsx` & `DoctorPatientDetailPage.tsx`)
- **Route**: `/doctor/patients` and `/doctor/patients/:id`
- **Assigned Patients Directory (`/doctor/patients`)**:
  - Fetches assigned patients via `GET /api/v1/doctors/me/patients` with search (`q`), pagination, and responsive layouts.
  - Table columns on desktop: Patient Name & Code, Age & Gender (computed from DOB), Phone, Visit Count, Last Visit Date, Next Appointment, Actions ("Open Workspace").
  - Mobile card view on `<768px` viewports displaying avatar, patient code, phone, visit count badge, last/next visits, and full-width "Open Workspace" button.
- **Patient Workspace (`/doctor/patients/:id`)**:
  - Clinician dossier header: Patient Name, Age from DOB, Gender, Phone, Patient Code, and Quick Action buttons ("New Note", "Create Task").
  - Three dedicated tabs:
    - **Overview**: Next scheduled consultation card, appointment history with this doctor, and open follow-up tasks checklist.
    - **Consultation Notes**: Clinical note timeline, draft indicators, locked finalised notes, correction addenda with bidirectional amends links, and slide-out editor drawer.
    - **Tasks**: Scoped patient follow-up tasks with optimistic checkbox completion and new task modal.
  - **Strict Privacy**: A doctor only sees patients who have appointments under their direct care. If an unauthorized or unassigned patient ID is requested, the API returns 404 and the UI renders a friendly clinical not-found page with a link to return to assigned patients.

### 7. Clinical Consultation Notes & Editor (`src/pages/doctor/DoctorNotesPage.tsx` & `DoctorNotesEditor.tsx`)
- **Doctor Notes Center (`/doctor/notes`)**:
  - Scoped to notes authored by the logged-in doctor across all patients via `GET /api/v1/notes?author=me`.
  - Comprehensive filters: Status (`all`, `draft`, `finalised`), Visibility (`all`, `clinical`, `shared`, `internal`), Patient selector, From/To creation date range, and pagination.
  - Interactive cards rendering patient name, consultation timestamp, status chips, plain-text body preview, correction links, and direct edit drawer trigger.
- **Doctor Notes Editor (`DoctorNotesEditor.tsx`)**:
  - **Strict Plain Text**: Plain text only with zero HTML rendering to completely prevent XSS. 5000 character limit with live character counter.
  - **Clinical Templates**: Five 1-click template insertion buttons (`Complaint`, `Findings`, `Diagnosis`, `Plan`, `Follow-up`).
  - **Visibility Selector**: Explicit labels and one-line descriptions:
    - "Private to me" (`clinical`) — Confidential physician assessment; inaccessible to patient, staff, or admin.
    - "Shared with patient" (`shared`) — Visible to patient in their portal once finalised.
    - "Internal: doctors and clinic staff" (`internal`) — Administrative clinical coordination note.
  - **Drafts & Autosave**: Visible Draft chip, manual Save Draft, automatic autosave after 5 seconds of inactivity once a draft exists, and `beforeunload` unsaved changes warning.
  - **Finalise Lock & Deletion**: Finalise locked permanently via `ConfirmModal`. Delete allowed strictly for drafts (guarded by `ConfirmModal`).
  - **Correction Addenda**: Finalised notes feature an "Add correction" action creating a new note referencing the parent note via `amends`, displaying bidirectional links ("Amends note from..." and "Amended by note from...").
  - **Follow-up Task**: 1-click action from any consultation note to create a follow-up task self-assigned to the doctor and linked to the patient with a target due date.

### 8. Approval Gate (`src/pages/doctor/DoctorApprovalGate.tsx`)
- When clinician `approvalStatus` is `pending` or `blocked`, all doctor pages except `Profile` and `Sign out` are restricted, rendering a clear status screen explaining the administration verification or restriction status.

---

## 9a. Admin Portal (`src/pages/admin/`)

Only the `admin` role can open `/admin`. Patients, doctors and staff are redirected to their own home; anonymous visitors go to `/sign-in`. The shell, sidebar and Clinic now card are described in `docs/DESIGN_SYSTEM.md` section 12. Every page follows the portal patterns in section 11 of that file.

| Page | Route | What it does |
|---|---|---|
| Overview (`AdminOverviewPage.tsx`) | `/admin` | Stat cards for patients, doctors online of total, appointments today, pending approvals and new leads this week. Pending approvals list with Approve and Block, today's appointments by status, and doctor presence with last seen. |
| Doctor approvals (`AdminApprovalsPage.tsx`) | `/admin/approvals` | Pending doctors with specialty, qualifications, registration number, fee and submitted date. Approve and Block open a `ConfirmModal` with an optional reason (max 500 characters, stored only in the audit log). |
| Appointments | `/admin/appointments` | Reuses `StaffAppointmentsPage`. The API applies admin permissions and never returns the visit reason to admin; the page never renders one. Accepts `?doctorId=` to open one doctor's schedule. |
| Doctors (`AdminDoctorsPage.tsx`) | `/admin/doctors` | `GET /doctors/admin/list` with approval tabs, specialty and presence (`online=true|false`) filters and search. Table with presence dot and approval chip; a drawer with details, Approve, Block or Unblock, and links to the doctor's day and week schedule. No clinical data. |
| Users (`AdminUsersPage.tsx`) | `/admin/users` | Directory with search, role and status filters. Create staff or admin (the API emails a set-password link), edit name, phone and role, block and unblock through `ConfirmModal`. Your own role is locked and your own Block action is disabled; `CANNOT_SELF_DEMOTE` is shown on the role field. |
| Reports (`AdminReportsPage.tsx`) | `/admin/reports` | Staff reports plus leads over time, doctor workload, no-shows and top staff, each with a text table. CSV export for leads, appointments and patients shows the API error when an export fails. The 366-day range limit and 7, 30 and 90-day quick ranges come from the staff reports page. |
| Settings (`AdminSettingsPage.tsx`) | `/admin/settings` | Clinic name, address, phone, email, working hours, cancellation window (0 to 48 hours) and max booking days ahead (1 to 90). Client validation mirrors the API, Save asks for confirmation, and `useUnsavedChangesGuard` protects unsaved changes. |
| Audit log (`AdminAuditLogPage.tsx`) | `/admin/audit-log` | `GET /audit-logs` with actor, action, entity and date range filters (Asia/Kolkata day bounds), pagination, readable action labels and a detail drawer showing only what the API returns. |

Unblock uses `POST /doctors/:id/approve`; the API records it as `DOCTOR_UNBLOCKED` when the doctor was blocked. Shared admin helpers (`ApprovalChip`, `UserStatusChip`, `useDoctorDecision`, `DoctorDecisionModal`) live in `src/pages/admin/adminShared.tsx`.

---

## 10. Testing & Quality Verification

Run commands from the repository root:
- `npm --prefix frontend test` — executes 216 Vitest unit and integration tests (29 test files) across components, UI primitives, labels, enum leak prevention, guards, tokenStore, API client, patient journey suite, staff portal suite, doctor portal part 1 and part 2 suites, the admin portal suite and the staff and admin parity test.
- `npm --prefix frontend run typecheck` — verifies TypeScript strict mode compilation (`tsc -b --noEmit`) with 0 errors.
- `npm --prefix frontend run build` — produces optimized production assets with code splitting and debugging statements stripped.
- `npm --prefix frontend audit` — checks for open npm security vulnerabilities (0 vulnerabilities).

---

## 10. Shared Portal Design System & Layout Standards

All role portals (Staff, Doctor, Admin, Patient) inherit a unified UI standard:

### 1. Top Bar & Header Navigation (`PortalLayout.tsx`)
- **Breadcrumb-Only Top Bar**: The sticky top bar displays pure breadcrumbs (e.g. `Staff / Appointments`) and the clinic name (`Bandra West Clinic`). The redundant page H1 is completely removed from the top bar.
- **Contextual Back Arrow**: The back arrow (`arrow_back`) appears strictly on sub-pages (e.g. `/staff/patients/:id`), never on top-level navigation hubs.
- **Single Page H1**: The page H1 exactly equals the active sidebar label (`Overview`, `Appointments`, `Leads`, `Patients`, `Tasks`, `Reports`) and features an informative one-line subtitle. No title is ever repeated twice on screen.
- **Inbox Group**: The `Notifications` item is permanently visible in the sidebar with its live unread counter badge. Non-collapsible to prevent hiding unread notifications. Removed redundant empty vertical spacer gaps in the sidebar.

### 2. Layout Stability & Scrollbars
- **Scrollbar Gutter**: Configured with `scrollbar-gutter: stable;` on `html` and portal scroll containers to prevent horizontal content layout shift when navigating between tall and short pages.
- **Zero Horizontal Overflow**: Constrained with `overflow-x: hidden;` and `min-w-0` on container flex layouts, completely eliminating overlay horizontal scrollbar artifacts (such as Chrome's native bottom-center scrollbar thumb) across 1440px, 1024px, 768px, and 390px viewports.

### 3. Centralized Enum Label Mapping (`src/lib/labels.ts`)
- Single source of truth for all backend enum formats converted to human-readable sentence-case strings without raw underscores:
  - Appointment status (`booked` -> "Booked", `in_consultation` -> "In consultation", `checked_in` -> "Checked in")
  - Appointment type (`online` -> "Online booking", `walk_in` -> "Walk-in")
  - Lead stage (`consultation_booked` -> "Consultation booked", `follow_up` -> "Follow-up")
  - Lead source (`website` -> "Website", `walk_in` -> "Walk-in", `phone` -> "Phone", `referral` -> "Referral")
  - Task priority (`high` -> "High", `medium` -> "Medium", `low` -> "Low")
  - Task status (`pending` -> "Pending", `completed` -> "Completed")
  - Patient status, user status, doctor approval status, gender, and user roles.
- Guarded by automated test suites (`labels.test.ts` and `enumLeakPrevention.test.tsx`) that assert no raw underscored or lowercase enum strings reach rendered UI text.

### 4. StatusChip Component (`src/components/ui/StatusChip.tsx`)
- Standardized indicator consisting of a colored dot indicator and human-readable text label.
- Semantic variant styles: `success` (emerald), `warning` (amber), `error` (rose/red), `info` (blue), `teal` (secondary), `neutral` (slate), `primary` (navy).
- Supports animated ping/pulse indicator for active statuses (`in_consultation`, `checked_in`).
- Appointment `Type` column uses a neutral chip ("Online booking" / "Walk-in") and never conflates with appointment status.

### 5. RowActions Pattern (`src/components/ui/RowActions.tsx`)
- Standardized table row interaction model:
  - One primary action rendered as a visible button (e.g. "Check In" or "View").
  - Secondary actions housed cleanly inside an accessible "More" menu (`more_vert`) with keyboard accessibility (Escape listener, click-outside handling).
  - Destructive actions (e.g. Cancel Appointment, Delete Task, Delete Note) always route through `ConfirmModal` with explicit confirmation prompt.

---

## 11. Real-Time Live Queue & Polling Fallback

- **Socket Singleton (`src/lib/socket.ts`)**: Maintains one Socket.io client instance authenticated with the in-memory access token from `tokenStore`. Automatically updates `socket.auth.token` and reconnects after token refreshes (`authRefresh.ts`), and disconnects cleanly on logout (`AuthContext.tsx`).
- **Query Invalidation (`src/lib/useRealtime.ts`)**: `useRealtime()` maps `appointment.changed`, `queue.changed`, `notification.created`, and `doctor.presence` events to TanStack Query `invalidateQueries` calls. `useRealtimeStatus()` exposes connection state without registering duplicate listeners.
- **Polling Fallback & Top Bar Indicator (`PortalLayout.tsx`)**: While connected, 15s/30s/60s background polling across `PortalLayout`, `NotificationBell`, `StaffOverviewPage`, `StaffDoctorsPage`, and `DoctorOverviewPage` is disabled. When disconnected/reconnecting, polling automatically resumes and a `"Reconnecting"` `StatusChip` (`variant="warning"`, `pulse`) renders in the portal top bar.
- **Patient Live Queue Pass (`PatientOpdPassesPage.tsx`)**: Displays live `StatusChip`, patients ahead count, and estimated wait time from `appointment.queuePosition`, refreshed automatically by realtime events.
- **Scroll Reset & Accessibility (`ScrollToTop.tsx`, `index.css`)**: Scrolls to top on `pathname` changes (ignoring query-string-only changes), respects `prefers-reduced-motion: reduce`, supports hash targets, and moves focus to the page `h1` or `<main>`.
- **Demo Mode & Public Legal Pages**: `usePublicConfig` reads `GET /api/v1/config/public`; `DemoMenu` renders when `demoMode` is `true`; `PortalLayout` shows a `"Demo"` `StatusChip` and fictional-data banner for `isDemo` users. Added `/cookies` (`CookiePage.tsx`), `favicon.svg`, `robots.txt`, `sitemap.xml`, and Open Graph tags in `index.html`.

