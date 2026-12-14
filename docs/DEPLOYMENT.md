# MedConsults CRM Deployment Guide

This document lists the deployment configuration for hosting the database on **MongoDB Atlas**, the API on **Render**, and the frontend SPA on **Vercel**.

---

## 1. MongoDB Atlas

1. Create a free M0 cluster and a database user with read/write access to your production database (keep `medconsults_crm_test` separate from production).
2. Restrict Network Access to your Render outbound IPs (or `0.0.0.0/0` only if required by dynamic Render IPs, with strong credentials).
3. Run index synchronization once against your target database before serving traffic:
   ```bash
   npm --prefix backend run db:indexes
   ```
4. Create the initial verified administrator account on a fresh deployment:
   - Set `SETUP_TOKEN` (at least 32 random characters) on Render, open `/setup` in your deployed frontend to create the first admin, and then **remove `SETUP_TOKEN`** from Render.
   - For local development, `npm --prefix backend run create-admin` remains available as a fallback.

---

## 2. Backend API on Render

- **Root Directory**: `backend`
- **Build Command**: `npm ci && npm run build`
- **Start Command**: `npm start`
- **Health Check Path**: `/api/v1/health`

### Required Backend Environment Variables (names only — never commit values)

| Variable | Notes |
| --- | --- |
| `NODE_ENV` | Set to `production` |
| `PORT` | Provided by Render (default `5000`) |
| `MONGODB_URI` | Production Atlas connection string |
| `MONGODB_URI_TEST` | Separate test database URI (only required when `NODE_ENV=test`, not needed in production) |
| `JWT_ACCESS_SECRET` | Random secret, minimum 32 characters (64+ recommended) |
| `JWT_ACCESS_EXPIRES_IN` | e.g. `15m` |
| `JWT_REFRESH_EXPIRES_IN` | e.g. `7d` |
| `REFRESH_TOKEN_DAYS` | Sliding refresh cookie lifetime in days (e.g. `30`) |
| `REFRESH_GRACE_SECONDS` | Benign refresh race grace window in seconds (e.g. `15`) |
| `CLIENT_URL` | Deployed Vercel frontend origin (e.g. `https://your-app.vercel.app`) |
| `CORS_ORIGINS` | Comma-separated allowed origins including the Vercel origin |
| `EMAIL_PROVIDER` | `brevo_api` (recommended) or `smtp` (default fallback) |
| `BREVO_API_KEY` | Required in production when `EMAIL_PROVIDER=brevo_api` |
| `SMTP_HOST` | Required in production only when `EMAIL_PROVIDER=smtp` |
| `SMTP_PORT` | Required in production only when `EMAIL_PROVIDER=smtp` |
| `SMTP_USER` | Required in production only when `EMAIL_PROVIDER=smtp` |
| `SMTP_PASS` | Required in production only when `EMAIL_PROVIDER=smtp` |
| `EMAIL_FROM` | Required in production (e.g. `MedConsults Clinic <noreply@yourdomain.com>`) |
| `DEMO_MODE` | Keep `false` (or omit) in any production deployment with real data |
| `REMINDERS_ENABLED` | `true` to enable the 5-minute reminder scheduler, or `false` |
| `SETUP_TOKEN` | Optional one-time token (32+ chars) for `/setup`; remove after creating the first admin |
| `ADMIN_EMAIL` | Only needed when running the local `npm run create-admin` fallback |
| `ADMIN_PASSWORD` | Only needed when running the local `npm run create-admin` fallback |

### Cross-Site Cookies & Proxy Notes
- `app.set('trust proxy', 1)` is enabled so Express and rate limiters read `X-Forwarded-For` behind Render's proxy.
- When `NODE_ENV=production`, refresh cookies are issued with `HttpOnly`, `Secure`, and `SameSite=None` so Vercel (`https://...vercel.app`) can send credentials to Render (`https://...onrender.com`).

### Email Provider & Troubleshooting
- **Option A (`EMAIL_PROVIDER=brevo_api`, recommended)**: Sends over HTTPS (`POST https://api.brevo.com/v3/smtp/email`) using `BREVO_API_KEY` and `EMAIL_FROM`, avoiding outbound SMTP port blocks on free hosting tiers.
- **Option B (`EMAIL_PROVIDER=smtp`, optional fallback)**: Uses Nodemailer with `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `EMAIL_FROM` for hosts that allow outbound SMTP.
- **Startup & Attempt Diagnostics**: The API logs `[email] config provider=... credentialsSet=true|false` at startup and one `[email]` line per delivery attempt (`outcome=accepted` or sanitized error code/message) without logging recipient addresses, tokens, passwords, or API keys.

#### Common Issues
1. **Blocked SMTP ports on free hosts (`ETIMEDOUT` / `ECONNREFUSED`)**: Many free tiers (including Render free instances) block outbound ports **25**, **465**, and **587**. Either switch your SMTP provider to port **`2525`** (if supported) or set `EMAIL_PROVIDER=brevo_api` with `BREVO_API_KEY` to send over HTTPS port 443.
2. **Wrong login (`EAUTH` / `535`)**: Verify `SMTP_USER` and `SMTP_PASS` (for Brevo SMTP, use your SMTP key rather than your account password) or check that `BREVO_API_KEY` is an active transactional API key (`HTTP_401` when invalid).
3. **Unverified sender (`HTTP_400` / `550`)**: Ensure the email address inside `EMAIL_FROM` (`Name <address@domain>`) matches a verified sender or authenticated domain in your email provider's dashboard.

---

## 3. Frontend SPA on Vercel

- **Root Directory**: `frontend`
- **Build Command**: `npm ci && npm run build`
- **Output Directory**: `dist`
- **SPA Routing**: Configured via [frontend/vercel.json](../frontend/vercel.json) (`/(.*) -> /index.html`).

### Required Frontend Environment Variables (names only)

| Variable | Notes |
| --- | --- |
| `VITE_API_URL` | Full Render API origin (no trailing slash) |
| `VITE_SOCKET_URL` | Full Render Socket.io origin (usually identical to `VITE_API_URL`) |
