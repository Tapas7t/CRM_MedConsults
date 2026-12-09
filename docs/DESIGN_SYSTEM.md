# MedConsults CRM Design System: Clinical Prestige

This document establishes the design tokens, visual hierarchy, portal shell architecture, and accessibility standards for the MedConsults CRM web platform.

---

## 1. Core Principles

1. **Clinical Prestige**: Clean, modern, trustworthy medical aesthetic utilizing deep forest teal, soft mint surfaces, and optical white cards.
2. **Glass Tactility**: Semi-transparent sidebar and floating surfaces with calibrated backdrop blur (16px), 1px soft light borders, and subtle inner specular highlights.
3. **Calm & Focused**: Minimal, non-distracting top bar; elimination of artificial "Live" indicators, tickers, and demo clutter.
4. **Strict Accessibility**: Full WCAG AA contrast compliance, keyboard focusability with visible focus rings, screen reader announcements (`aria-label`, `aria-current`, `aria-hidden`), and icon tooltips.

---

## 2. Color Palette & Semantic Tokens

All color styles are consumed strictly via CSS-native variables in `@theme`:

| Token Name | Hex Value | Semantic Usage |
| :--- | :--- | :--- |
| `--color-primary` | `#0D3B3E` | Deep Forest Teal base for glass sidebar, brand accents, primary buttons |
| `--color-on-primary` | `#FFFFFF` | Primary white text on deep teal surfaces |
| `--color-secondary` | `#3FA396` | Clinical Teal Accent for active pills, verified markers, focus rings |
| `--color-surface` | `#FFFFFF` | Pure optical white surface |
| `--color-surface-dim` | `#F0F7F5` | Cool mint surface tint |
| `--color-surface-container-low` | `#F4FBF9` | Ambient mint background for portal shell |
| `--color-surface-container` | `#E6F4F1` | Soft mint container surface |
| `--color-surface-container-high` | `#D8ECE8` | Highlight container surface |
| `--color-on-surface` | `#0F292B` | Deep slate-teal text for primary headlines (11:1+ contrast) |
| `--color-on-surface-variant` | `#4A6062` | Muted slate text for secondary metadata (7:1+ contrast) |
| `--color-outline-variant` | `#C8DED9` | Subtle borders and dividers |
| `--color-error` | `#BA1A1A` | Notification badges and error alerts |

---

## 3. Typography Scale

- **Headlines & Display**: Plus Jakarta Sans (`var(--font-headline)`), tight tracking (`-0.02em` to `-0.03em`), font weight 700 / 800.
- **Body & Controls**: Inter (`var(--font-sans)`), font weight 400 (regular), 500 (medium), 600 (semibold).
- **Editorial Accents**: Newsreader Italic (`var(--font-editorial)`).
- **Tabular Data**: Monospace font feature settings for tokens, counters, and statistics (`font-mono`).

---

## 4. Spacing Tokens & 8px Grid

The portal shell strictly adheres to an 8px modular spacing grid:

| Scope | Spacing Token | Pixels | Classes |
| :--- | :--- | :--- | :--- |
| **Portal Content Viewport** | Content Padding | 24px (mobile/tablet/desktop) / 32px (>= 1280px) | `p-6 xl:p-8` |
| **Section Layout** | Section Gap | 24px | `gap-6` |
| **Card Padding** | Card Internal Padding | 20px / 24px | `p-5` / `p-6` |
| **Sidebar Padding** | Brand Header Height | 80px | `h-20 px-5` |
| **Sidebar Sections** | Section Spacing | 20px / 24px | `gap-5` / `gap-6` |
| **Sidebar Items** | Item Padding | 14px horizontal, 10px vertical | `px-3.5 py-2.5` |
| **Grid Unit** | Base Unit | 8px | Increments of 8px |

---

## 5. Glass Sidebar Specifications

The desktop sidebar is rendered with a calibrated glass treatment:

```css
aside {
  width: 264px; /* Expanded state */
  /* Collapsed state: 72px */
  background-color: color-mix(in srgb, var(--color-primary) 85%, transparent);
  backdrop-filter: blur(16px);
  border-right: 1px solid rgba(255, 255, 255, 0.1);
  box-shadow: inset 0 1px 0 0 rgba(255, 255, 255, 0.12), inset -1px 0 0 0 rgba(255, 255, 255, 0.06);
}

@supports not (backdrop-filter: blur(16px)) {
  aside {
    background-color: var(--color-primary); /* Solid fallback */
  }
}
```

### Sidebar Sections (Staff Role):
1. **Brand Header**:
   - Monogram logo (`MC`) and name linking to `"/"` with accessible name `"MedConsults home"`.
   - Accessible collapse toggle button (`aria-label="Collapse sidebar"` / `"Expand sidebar"`).
   - UI preference persisted in `localStorage` (`portal_sidebar_collapsed`).
2. **Workspace Section** (`WORKSPACE` label):
   - Overview (`/staff`)
   - Appointments (`/staff/appointments`)
   - Tasks (`/staff/tasks`)
3. **People Section** (`PEOPLE` label):
   - Leads (`/staff/leads`)
   - Patients (`/staff/patients`)
4. **Inbox Section** (`INBOX` label):
   - Notifications (`/notifications`) with unread badge counter (`data-testid="notifications-unread-badge"`).
   - Toggles portal dropdown or navigates to `/notifications`.
5. **Flexible Spacer**:
   - `flex-1` spacer maintaining bottom docking.
6. **"Clinic Now" Glass Card**:
   - Compact glass card with live API metrics:
     - Doctors online of total (links to `/staff`)
     - Patients waiting (links to `/staff/appointments`)
     - Tasks due today (links to `/staff/tasks`)
   - Collapses to a compact status indicator in 72px rail mode.
7. **Pinned Bottom Area**:
   - Reports (`/staff/reports`, icon `bar_chart`).
   - User Card: Clinician avatar, user name, role label, and clear Sign out button.

### Active Item Styling:
- **Pill Container**: `bg-white/15 text-white font-semibold backdrop-blur-sm border border-white/10 shadow-xs`.
- **Accent Indicator**: `absolute left-0 top-1.5 bottom-1.5 w-1 bg-secondary rounded-r-full`.
- **Accessibility**: Marked with `aria-current="page"`.
- **Hover/Focus**: `hover:bg-white/10`, `focus-visible:ring-2 focus-visible:ring-secondary`.

---

## 6. Calm Top Bar Specifications

The portal top bar provides a minimal, calm context header:
- **Left**: Mobile menu hamburger trigger (`lg:hidden`) and page title / breadcrumb (`text-base sm:text-lg font-bold text-on-surface`).
- **Right**: Clean clinic name `"Bandra West Clinic"` with **no "Live" text** and no pulsing dot.
- **Cleanliness**: Duplicate notification bell, user avatar chip, and sign out button are strictly removed from the top bar to avoid redundancy.
- **Mobile Drawer**: On viewports `< 1024px`, the hamburger opens a slide-out drawer containing identical sections and actions.

---

## 7. Doctor Portal Shell & Status Patterns

The Doctor Portal under `/doctor` uses `PortalLayout` with the clinical glass sidebar configured for clinicians:

1. **Brand Header**: Monogram `MC` and title `"Doctor"`.
2. **Workspace Section**:
   - `Overview` (`/doctor`, icon `space_dashboard`): Stat cards, live OPD queue with single-consultation state machine, "My Statistics" with 7/30/90-day intervals.
   - `Calendar` (`/doctor/calendar`, icon `calendar_month`): Week, Day, Month, and Agenda views with availability shading, blocked dates, and appointment detail `Drawer`.
   - `Availability` (`/doctor/availability`, icon `schedule`): Recurring weekly session editor, slot duration selector (10, 15, 20, 30 min), planned leave manager, slot preview, and unsaved changes guard.
   - `Tasks` (`/doctor/tasks`, icon `task_alt`): Personal clinical tasks restricted to doctor's assigned patients.
3. **People Section**:
   - `Patients` (`/doctor/patients`, icon `group`): Directory of patients with appointments under this doctor.
   - `Notes` (`/doctor/notes`, icon `description`): Clinical and shared consultation records.
4. **Inbox Section**:
   - `Notifications` (`/notifications`, icon `notifications`): Notification center with unread badge.
5. **Doctor "My Status" Card**:
   - Compact glass card collapsed to two rows by default and never clipped:
     - Row 1: "My Status" label with online toggle button (`PATCH /doctors/me/online`) and pulsing status dot.
     - Row 2: Three compact metrics: Waiting, In Consult, Done today.
   - Heartbeat transmitted every 60 seconds while the browser tab is visible and doctor is online.
6. **Approval Gate**:
   - When clinician `approvalStatus` is `pending` or `blocked`, all doctor pages except `Profile` and `Sign out` are guarded, rendering a reassuring clinical status screen.

---

## 8. Shared Component: Drawer (`src/components/ui/Drawer.tsx`)

A keyboard-accessible slide-out side sheet adhering strictly to portal design tokens:
- **Structure**: Semi-transparent backdrop (`bg-slate-900/40 backdrop-blur-sm`), sliding panel (`bg-white border-l border-teal-100/80 shadow-2xl`).
- **Sizes**: `sm` (max-w-sm), `md` (max-w-md), `lg` (max-w-lg).
- **Accessibility**: `role="dialog"`, `aria-modal="true"`, `aria-label`, Escape key listener, body overflow lock while active, close icon button.
- **Slots**: `title`, `description`, `children`, `footer`.

---

## 9. Interactive StatCard (`src/components/ui/StatCard.tsx`)

Enhanced `StatCard` to support interactive filtering behavior across dashboards:
- **Interactive Props**: `onClick?: () => void`, `isActive?: boolean`.
- **Keyboard & Accessibility**: When `onClick` is provided, wraps the card content in an accessible `<button>` element with `type="button"`, `aria-pressed={isActive}`, and full keyboard navigation.
- **Active State Tokens**: `border-[#3FA396] ring-2 ring-[#3FA396]/20 bg-[#F4FBF9]` with deep forest teal label styling for unambiguous visual affordance.

---

## 10. Consultation Notes Patterns & Editor Standards

The Doctor Consultation Notes Editor (`DoctorNotesEditor.tsx`) follows strict portal design and accessibility standards:
- **Strict Plain Text**: Plain text only with zero HTML rendering to guarantee complete protection against XSS injection. 5000 character limit with real-time countdown counter (`{body.length} / 5000`).
- **Template Action Insertion**: Five rapid-insert buttons (`Complaint`, `Findings`, `Diagnosis`, `Plan`, `Follow-up`) styled with subtle surface containers (`bg-[#F0F7F5] text-[#0D3B3E] hover:bg-[#E6F4F1]`).
- **Explicit Visibility Radio Chips**: Three distinct options with human-readable labels and dedicated helper text:
  - "Private to me" (`clinical`) — Confidential physician assessment; inaccessible to patient, staff, or admin.
  - "Shared with patient" (`shared`) — Visible to patient in their portal once finalised.
  - "Internal: doctors and clinic staff" (`internal`) — Administrative clinical coordination note.
- **Drafts, Autosave & Browser Guard**:
  - Visible Draft status chip (`StatusChip` with amber warning variant).
  - Manual "Save Draft" button.
  - Automatic autosave triggered after 5 seconds of keyboard inactivity once a draft note is created.
  - `beforeunload` event listener preventing accidental tab closure with unsaved changes.
- **Finalise & Permanent Lock**: Finalising transitions the note to locked read-only state guarded by an accessible `ConfirmModal` detailing the irreversible nature of finalisation.
- **Correction Addenda (`amends`)**: Locked notes feature an "Add correction" action creating a child note linked via `amends`, rendering bidirectional links ("Amends note from..." and "Amended by note from...") with date and author metadata.
- **Self-Assigned Follow-up Task**: 1-click modal action creating a task self-assigned to the doctor and linked to the patient with a target due date.

---

## 11. Portal Patterns

These patterns are taken from what the staff pages actually render. Every portal page (staff, doctor, admin) follows them. Admin pages express them with token classes only.

| Pattern | Rule | Shared Component |
|---|---|---|
| Page header | `PageHeader` with an H1 equal to the sidebar label, optional breadcrumbs, and a one-line subtitle. Actions sit on the right. Badges use `StatusChip`. | `src/components/ui/PageHeader.tsx` |
| Top bar | Breadcrumbs and the clinic name only. No page title, no "Live" wording. | `PortalLayout` |
| Stat row | `StatCard` grid (`grid-cols-2 md:grid-cols-3 xl:grid-cols-5` or 4 across). Supports `to` links, `onClick` interactive filtering, and `Skeleton` values. | `src/components/ui/StatCard.tsx` |
| Filter bar | `FilterBar` wrapping `Card padding="sm"` with search `Input` (`search` icon), `Select` filters, optional `Tabs variant="pill"`, and right-aligned `actions`. Changing a filter resets to page 1. | `src/components/ui/FilterBar.tsx` |
| Section card | `SectionCard` wrapping `Card` with a `font-headline` `h2` title, optional `subtitle`, and an optional `{ label, to }` link or custom `action` slot on the right. | `src/components/ui/SectionCard.tsx` |
| Empty state | `EmptyState` with `<Icon>`, a title, a description, and an optional action button. A "Clear filters" action appears only when filters are set. | `src/components/ui/EmptyState.tsx` |
| Tables | `text-xs` body, header `bg-teal-50/50 border-b border-teal-100`, uppercase `tracking-wider font-semibold` labels in on-surface-variant, cells `py-2.5 px-4`, rows `h-14` with `divide-teal-50`. The shared `Table` components render exactly this. | `StaffPatientsPage`, `StaffOverviewPage` |
| Row actions | `RowActions`: one visible primary action, the rest in the More menu. Destructive actions open `ConfirmModal`. | `StaffAppointmentsPage` |
| Details | `Drawer` for read-only detail, `Modal` for forms. | `StaffDoctorsPage`, `StaffAppointmentsPage` |
| Loading | A `Skeleton` layout with a `data-testid` is shown first; the empty state never shows while loading. | All staff pages |
| Empty | `EmptyState` with an icon, a title and a hint. A "Clear filters" action appears only when filters are set. | `StaffPatientsPage` |
| Errors | `ErrorState` with the API message and a Retry button. Each page sits inside the route-level error boundary in `PortalLayout`. | `StaffOverviewPage` (inline), `PortalLayout` |
| Labels | Enum values always go through `src/lib/labels.ts`. Names are real; a missing value shows `—`, never a fallback word. | All staff pages |
| Charts | Every chart has a text table alternative (`<details>` "View as table"). | `StaffReportsPage` |

---

## 12. Admin Portal Shell

The admin portal under `/admin` uses the same `PortalLayout` and glass sidebar as staff and doctor.

1. **Brand Header**: monogram `MC` and the label `"Admin"`.
2. **Workspace**: Overview (`/admin`, `space_dashboard`), Doctor approvals (`/admin/approvals`, `verified_user`, with a pending count badge `data-testid="doctor-approvals-badge"`), Appointments (`/admin/appointments`, `calendar_month`).
3. **People**: Doctors (`/admin/doctors`, `stethoscope`), Users (`/admin/users`, `manage_accounts`).
4. **Inbox**: Notifications (`/notifications`).
5. **Clinic now card**: collapsed by default for admin. Rows: doctors online of total (links to `/admin/doctors`), patients waiting (links to `/admin/appointments`) and pending approvals (links to `/admin/approvals`).
6. **Pinned bottom**: Reports (`bar_chart`), Settings (`settings`), Audit log (`history`) and the user card with Sign out.

Doctor presence follows the API rule everywhere: a doctor is online only when `isOnline` is true and the last heartbeat is younger than 2 minutes.

---

## 13. Shared Parts Added for the Admin Portal

| Part | File | Use |
|---|---|---|
| `PresenceDot` | `src/components/ui/PresenceDot.tsx` | Online or offline dot with an accessible name (`role="img"`, `aria-label` "Online" / "Offline") and an optional text label. `isPresenceOnline(isOnline, lastSeenAt)` applies the 2-minute heartbeat rule. |
| `ErrorState` | `src/components/ui/ErrorState.tsx` | Inline `role="alert"` error card with a title, the API message and an optional Retry button. Token classes only. |
| `useUnsavedChangesGuard` | `src/lib/useUnsavedChangesGuard.tsx` | Warns on tab close (`beforeunload`) and intercepts in-app link clicks while a form is dirty, opening a `ConfirmModal` ("Leave without saving?"). Returns `{ guardModal }` to render. |
| `Table` (updated) | `src/components/ui/Table.tsx` | Now renders the staff table pattern from section 11 with token classes, so admin tables match staff tables. |
| Label maps | `src/lib/labels.ts` | `AUDIT_ACTION_LABELS`, `AUDIT_ENTITY_LABELS`, `PRESENCE_LABELS` and the `blocked` doctor approval label. |

The admin STYLE LOCK test (`src/pages/admin/__tests__/adminPortal.test.tsx`) scans admin pages and these parts for hex, rgb and hsl colours, font-family declarations, arbitrary font classes, direct icon imports and one-off status colours. The parity test (`adminParity.test.tsx`) resolves the classes of the staff and admin overviews to token values and fails on any difference.


