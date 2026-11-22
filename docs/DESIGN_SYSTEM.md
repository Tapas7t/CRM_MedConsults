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
