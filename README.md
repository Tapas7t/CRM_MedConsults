# MedConsults CRM

Single-clinic CRM and out-patient department (OPD) queue booking platform built with React, Express, TypeScript, MongoDB Atlas, and Socket.io.

**Live Demo:** [https://crm-med-consults.vercel.app](https://crm-med-consults.vercel.app)

> **Note:** The API runs on a free Render instance that sleeps when idle, so the first request after inactivity can take up to a minute. Use **"Try a demo"** on the sign-in pages (when `DEMO_MODE=true`) for one-click access to the Patient, Doctor, Staff, and Admin portals with fictional data.

---

## Screenshots

| View | Preview |
| --- | --- |
| Public Landing & Doctor Search | ![Public Landing](docs/readme/hero-1440.png) |
| Patient Trust & Booking Discovery | ![Patient Booking Discovery](docs/readme/trust-cards-1440.png) |
| Staff Leads Pipeline (Kanban Board) | ![Staff Leads Board](docs/readme/staff-leads-board-1440.png) |
| Doctor Patient Workspace | ![Doctor Workspace](docs/readme/doctor-workspace-1440.png) |
| Clinic Operations Overview | ![Clinic Operations](docs/readme/staff-overview-1440.png) |
| Mobile Responsive View (390px) | ![Mobile View](docs/readme/hero-390.png) |

---

## Features by Role

- **Patient**: Search approved doctors by specialty, name, or today's availability; book slots with conflict prevention; receive a digital OPD queue pass (sequential token + QR code) with live queue updates; cancel or reschedule (2-hour window); read shared finalised consultation notes; manage profile and notifications.
- **Doctor**: Operate the live OPD queue (Call In, Complete, No-Show with single-consultation enforcement); view Day/Week/Month/Agenda calendar; configure weekly availability, slot duration, and leave; manage assigned patients and workspace; author plain-text consultation notes (`clinical`, `shared`, `internal`) with 5s autosave, finalise lock, and `amends` corrections; track follow-up tasks.
- **Staff (Reception)**: Track today's KPIs, online clinicians, and live appointments; check in patients manually or by appointment code; register walk-ins with sequential tokens; run the 7-column Leads Kanban pipeline with 1-click patient conversion; view Patient 360 dossiers (clinical notes excluded); manage tasks and clinic reports.
- **Admin**: Approve, block, or unblock doctor applications; manage team users (invite Staff or Admins with set-password emails and last-admin protection); view clinic appointments (visit reasons omitted); export sanitized CSV reports; inspect the audit log; configure clinic settings.

---

## Tech Stack & Architecture

- **Frontend (Vercel)**: React 19, Vite, TypeScript (strict), Tailwind CSS v4, React Router, TanStack Query, React Hook Form + Zod, Axios, Socket.io Client.
- **Backend (Render)**: Node.js, Express 5, TypeScript (strict), Mongoose, Zod, Helmet, `express-rate-limit`, `express-mongo-sanitize`, Socket.io, `node-cron`, Nodemailer.
- **Database**: MongoDB Atlas (`medconsults_crm` for runtime, isolated `medconsults_crm_test` when `NODE_ENV=test`, and `mongodb-memory-server` for local/CI tests).
- **Email Delivery**: Brevo transactional HTTPS API (`EMAIL_PROVIDER=brevo_api` with `BREVO_API_KEY`, recommended) or SMTP via Nodemailer (`EMAIL_PROVIDER=smtp`, optional fallback for hosts allowing outbound SMTP), with 10s timeout, retries with backoff, console fallback in development, and sanitized `[email]` diagnostics.
- **Real-time & Reminders**: Socket.io rooms (`user:{id}`, `doctor:{doctorId}`, `clinic`) emit non-PII events post-commit with automatic polling fallback; `node-cron` sends atomic 24-hour and 2-hour appointment reminders when `REMINDERS_ENABLED=true`.
- **UI Reference**: Design tokens and layouts are derived from [docs/design-reference](docs/design-reference).

---

## Security Highlights

- Passwords hashed with `bcryptjs`; verification (24-hour TTL), password-reset, and refresh tokens stored strictly as SHA-256 hashes.
- Short-lived JWT access tokens kept in memory; rotating `HttpOnly` refresh cookies (`SameSite=None; Secure` in production) with reuse detection that revokes all sessions.
- Account lockout after 5 failed logins (15 minutes), per-IP rate limiting on auth and public routes, and Zod validation on all inputs and environment variables.
- Role and ownership checks on every route (404 on ownership failures), full audit logging for sensitive actions, and clinical notes restricted to the author doctor (plus shared finalised notes for the patient).

---

## Local Setup

1. Install dependencies:
   ```bash
   npm --prefix backend install
   npm --prefix frontend install
   ```
2. Copy environment templates and fill in your local values (never commit `.env` files):
   ```bash
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env
   ```
   - **Backend (`backend/.env.example`)**: `NODE_ENV`, `PORT`, `MONGODB_URI`, `MONGODB_URI_TEST` (test only), `JWT_ACCESS_SECRET`, `JWT_ACCESS_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN`, `REFRESH_TOKEN_DAYS`, `REFRESH_GRACE_SECONDS`, `CLIENT_URL`, `CORS_ORIGINS`, `EMAIL_PROVIDER` (`brevo_api` recommended, `smtp` optional fallback), `BREVO_API_KEY`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`, `DEMO_MODE`, `REMINDERS_ENABLED`, `SETUP_TOKEN`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`.
   - **Frontend (`frontend/.env.example`)**: `VITE_API_URL`, `VITE_SOCKET_URL`.
3. Create the first admin:
   - **Fresh deployment**: Set `SETUP_TOKEN` (32+ chars), open `/setup` (or click **First-time setup** on `/team/sign-in`), create the admin, then remove `SETUP_TOKEN`.
   - **Local CLI fallback**: Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` and run `npm --prefix backend run create-admin`.

---

## Scripts & Testing

| Command | Purpose |
| --- | --- |
| `npm --prefix backend run dev` | Start backend development server |
| `npm --prefix frontend run dev` | Start frontend development server |
| `npm --prefix backend test -- --maxWorkers=4` | Backend Vitest + Supertest suite (38 files, 293 tests) |
| `npm --prefix frontend test` | Frontend Vitest + Testing Library suite (33 files, 226 tests) |
| `npm --prefix backend run build` | Compile backend TypeScript to `dist/` |
| `npm --prefix frontend run build` | Typecheck and build frontend SPA to `dist/` |
| `npm --prefix frontend run lint` | Run ESLint on frontend |
| `npm --prefix backend run db:seed` | Seed idempotent fictional clinic and demo data |
| `npm --prefix backend run reset-demo` | Reset demo appointments, leads, and tasks |
| `npm --prefix backend run create-admin` | Create an initial verified admin from env vars |

---

## Documentation & Roadmap

- [docs/PROJECT_SPEC.md](docs/PROJECT_SPEC.md) - Product specification, data models, and business rules
- [docs/API.md](docs/API.md) - REST API contracts and Socket.io events
- [docs/FRONTEND.md](docs/FRONTEND.md) - Frontend architecture, tokens, and component patterns
- [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) - Design tokens, typography, and portal UI standards
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) - MongoDB Atlas, Render, and Vercel deployment guide
- [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md) - Phase history and operational status
- **Roadmap**: Future optional enhancements and out-of-scope items are tracked in [docs/OPTIONAL_FEATURES.md](docs/OPTIONAL_FEATURES.md).

---

## Disclaimer & License

All patient, clinician, staff, and appointment records in MedConsults CRM are strictly fictional. This is a software engineering portfolio project, does not provide medical advice, and must not be used with real patient data. Never enable `DEMO_MODE` in a production environment containing real records.

Licensed under the [MIT License](LICENSE).
