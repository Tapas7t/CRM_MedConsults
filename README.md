# MedConsults CRM

Single-clinic customer relationship management (CRM) and out-patient department (OPD) queue booking platform built with React, Express, TypeScript, MongoDB Atlas, and Socket.io.

**Live Demo:** [https://crm-med-consults.vercel.app](https://crm-med-consults.vercel.app)

> **Cold-start note:** The API is hosted on a free Render instance that sleeps when idle, so the first request after inactivity can take up to 60 seconds. Use **"Try a demo"** on the sign-in pages (when `DEMO_MODE=true`) for one-click access to the Patient, Doctor, Staff, and Admin portals with fictional data.

---

## Screenshots

| View | Preview |
| --- | --- |
| Public Home & Doctor Discovery | ![Public Home](docs/screenshots/hero-1440.png) |
| Reception Desk Overview | ![Staff Overview](docs/screenshots/staff-overview-1440.png) |
| Leads Pipeline (Kanban Board) | ![Leads Board](docs/screenshots/staff-leads-board-1440.png) |
| Doctor Patient Workspace | ![Doctor Workspace](docs/screenshots/doctor-workspace-1440.png) |
| Consultation Notes Editor | ![Doctor Notes Editor](docs/screenshots/doctor-editor-1440.png) |
| Clinic Performance Reports | ![Clinic Reports](docs/screenshots/staff-reports-normal.png) |

---

## Features by Role

- **Patient**: Search approved doctors by specialty, name, or today's availability; book slots with conflict prevention; receive a digital OPD queue pass (sequential token + QR code) with live queue updates; manage upcoming/past/cancelled appointments (2-hour cancel/reschedule window); read shared finalised consultation notes; manage profile and notifications.
- **Doctor**: Manage live OPD queue (Call In, Complete, No-Show with single-consultation enforcement); view Day/Week/Month/Agenda calendar; configure weekly availability intervals, slot duration, and planned leave; access assigned patients and patient workspace; author plain-text consultation notes with visibility tiers (`clinical`, `shared`, `internal`), 5s autosave, finalise lock, and `amends` corrections; track follow-up tasks.
- **Staff (Reception)**: Monitor today's KPIs, online clinicians, and live appointments; check in patients manually or by appointment code; register walk-ins with sequential token assignment; manage the 7-column Leads Kanban pipeline with 1-click patient conversion; view Patient 360 dossiers (strictly excluding clinical notes); manage tasks and clinic reports.
- **Admin**: Review, approve, block, or unblock doctor applications; manage clinic team accounts (including inviting Staff and Admins with set-password emails and last-admin protection); view clinic-wide appointments (without visit reasons); export sanitized CSV reports; inspect the security/operations audit log; configure clinic settings.

---

## Tech Stack & Architecture

- **Frontend (Vercel)**: React 19, Vite, TypeScript (strict), Tailwind CSS v4, React Router, TanStack Query, React Hook Form + Zod, Axios, Socket.io Client.
- **Backend (Render)**: Node.js, Express 5, TypeScript (strict), Mongoose, Zod, Helmet, `express-rate-limit`, `express-mongo-sanitize`, Socket.io, `node-cron`, Nodemailer.
- **Database**: MongoDB Atlas (`medconsults_crm` for app data, isolated `medconsults_crm_test` when `NODE_ENV=test`; parallel `mongodb-memory-server` for unit/integration tests).
- **Email Delivery**: Brevo transactional HTTPS API (`EMAIL_PROVIDER=brevo_api` with `BREVO_API_KEY`) or SMTP via Nodemailer (`EMAIL_PROVIDER=smtp`), with 10s timeout, retries with backoff, console fallback in development, and sanitized `[email]` diagnostics.
- **Real-time & Reminders**: Socket.io rooms (`user:{id}`, `doctor:{doctorId}`, `clinic`) emit non-PII events post-commit with automatic polling fallback; `node-cron` dispatches atomic 24-hour and 2-hour appointment reminders when `REMINDERS_ENABLED=true`.

---

## Security & Privacy Highlights

- Passwords hashed with `bcryptjs`; verification, password-reset, and refresh tokens stored strictly as SHA-256 hashes.
- Short-lived JWT access tokens kept in memory; rotating `HttpOnly` refresh cookies (`SameSite=None; Secure` in production) with reuse detection that revokes all sessions.
- Account lockout after 5 failed logins (15 minutes), strict per-IP rate limiting on auth and public endpoints, and Zod validation on all inputs and environment variables.
- Ownership and role checks on every route (404 for cross-user resources); clinical notes and appointment visit reasons are never exposed to staff or admin roles.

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
   - **Backend variables** (see [backend/.env.example](backend/.env.example)): `NODE_ENV`, `PORT`, `MONGODB_URI`, `MONGODB_URI_TEST` (test only), `JWT_ACCESS_SECRET`, `JWT_ACCESS_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN`, `REFRESH_TOKEN_DAYS`, `REFRESH_GRACE_SECONDS`, `CLIENT_URL`, `CORS_ORIGINS`, `EMAIL_PROVIDER`, `BREVO_API_KEY`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`, `DEMO_MODE`, `REMINDERS_ENABLED`, `SETUP_TOKEN`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`.
   - **Frontend variables** (see [frontend/.env.example](frontend/.env.example)): `VITE_API_URL`, `VITE_SOCKET_URL`.
3. Create the first admin:
   - **Fresh deployment**: Set `SETUP_TOKEN` (32+ chars), open `/setup` (or click **First-time setup** on `/team/sign-in`), create the admin, then remove `SETUP_TOKEN`.
   - **Local CLI fallback**: Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` and run `npm --prefix backend run create-admin`.

---

## Scripts & Testing

| Command | Purpose |
| --- | --- |
| `npm --prefix backend run dev` | Start backend development server |
| `npm --prefix frontend run dev` | Start frontend development server |
| `npm --prefix backend test -- --maxWorkers=4` | Run backend Vitest + Supertest suite (38 files, 293 tests) |
| `npm --prefix frontend test` | Run frontend Vitest + Testing Library suite (33 files, 226 tests) |
| `npm --prefix backend run build` | Compile backend TypeScript to `dist/` |
| `npm --prefix frontend run build` | Typecheck and build frontend SPA to `dist/` |
| `npm --prefix backend run lint` / `npm --prefix frontend run lint` | Run ESLint / typecheck checks |
| `npm --prefix backend run db:seed` | Seed idempotent fictional clinic & demo data |
| `npm --prefix backend run reset-demo` | Reset demo appointments, leads, and tasks |
| `npm --prefix backend run create-admin` | Create an initial verified admin from env vars |

---

## Documentation

- [docs/PROJECT_SPEC.md](docs/PROJECT_SPEC.md) - Product specification, data models, and business rules
- [docs/API.md](docs/API.md) - REST API contracts and Socket.io events
- [docs/FRONTEND.md](docs/FRONTEND.md) - Frontend architecture, routes, and component patterns
- [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) - Design tokens, typography, and portal UI standards
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) - MongoDB Atlas, Render, and Vercel deployment guide
- [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md) - Phase history and operational status

---

## Portfolio Disclaimer

All patient, clinician, staff, and appointment records in MedConsults CRM are strictly fictional. This project is a software engineering portfolio demonstration, does not provide medical advice or clinical services, and must not be used with real patient data. Never enable `DEMO_MODE` in a production environment containing real records.
