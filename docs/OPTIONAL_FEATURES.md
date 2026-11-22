# MedConsults CRM Optional Features Backlog

This document maintains the technical backlog of deferred features and explicit out-of-scope boundaries for MedConsults CRM. Each entry details the rationale for postponement alongside an outline of what implementation would entail.

---

## Deferred nice-to-have features

### 1. Google sign-in
- **Why deferred**: Deferred to prioritize core email/password authentication, role-based access control, and strict in-memory token security before adding external OAuth identity providers.
- **What it would involve**: Implementing Google OAuth 2.0 / OpenID Connect authorization code flow, verifying ID tokens on the backend, handling account linking with existing patient records, and updating frontend login buttons.

### 2. Dark mode
- **Why deferred**: Deferred to keep visual design focused on the Clinical Prestige aesthetic and WCAG AA contrast compliance across healthcare cards, badges, and tokens first.
- **What it would involve**: Defining dark mode CSS color tokens for surface, primary, and secondary palettes, and adding a theme toggle with persistent preference in local storage or system preference detection.

### 3. Doctor photos
- **Why deferred**: Deferred to prevent broken external image dependencies and ensure crisp, uniform presentation across clinicians using initials avatars.
- **What it would involve**: Adding secure doctor profile image upload with dimension and format validation, Cloud Storage object serving, image optimization pipeline, and fallback initials rendering.

### 4. Demo menu and demo-login hardening
- **Why deferred**: Deferred because the current environment flag (`DEMO_MODE=true`) and seeded demonstration accounts sufficiently serve local evaluation and portfolio walkthroughs.
- **What it would involve**: Adding IP allowlisting, strict production compile-time stripping of demo assets, automated database reset crons, and read-only sandboxing for administrative settings.

### 5. Change password while signed in
- **Why deferred**: Deferred in favor of the unauthenticated forgot/reset password email recovery flow which covers account recovery for all roles.
- **What it would involve**: Adding a `POST /api/v1/auth/change-password` endpoint validating the current password against bcrypt hash, updating to a new hash, revoking other refresh tokens, and adding a settings form in user profile views.

### 6. Active sessions page
- **Why deferred**: Deferred as the backend already enforces a maximum of 5 concurrent sessions per user with automatic FIFO pruning and token reuse revocation.
- **What it would involve**: Storing device metadata (user-agent, IP, approximate location, login timestamp) alongside refresh token hashes, exposing a `GET /api/v1/auth/sessions` endpoint, and providing a "Revoke session" button in user settings.

### 7. Patient data export and account deletion
- **Why deferred**: Deferred to focus on core appointment booking and consultation record viewing during initial clinical portal phases.
- **What it would involve**: Implementing a data export endpoint generating a downloadable JSON/PDF archive of patient profile and appointment history, and an account deletion flow that applies soft deletion while preserving legally mandated clinical consultation history.

### 8. Camera QR scanning for check-in
- **Why deferred**: Deferred because manual alphanumeric code entry (`/by-code/:code`) is already fully functional, fast, and does not require browser camera hardware permissions.
- **What it would involve**: Integrating an in-browser HTML5 barcode/QR camera scanner library on the reception staff check-in screen to scan physical passes or mobile device screens directly.

### 9. Patient reviews
- **Why deferred**: Deferred to prevent unverified feedback loops and maintain a focused in-clinic booking and consultation CRM workflow.
- **What it would involve**: Creating a Review data model linked to completed appointments, star rating and text fields, moderation workflows for clinic staff, and public aggregation on doctor profile cards.

### 10. Document uploads
- **Why deferred**: Deferred to avoid complex multi-part file validation, virus scanning, and storage costs during initial portal development.
- **What it would involve**: Setting up private cloud object storage, pre-signed upload URLs, file type/size validation (PDF, JPEG), and a patient document gallery for medical records and lab reports.

### 11. Global search and print daily roster
- **Why deferred**: Deferred as reception staff can currently filter and view daily queues through the existing appointments module.
- **What it would involve**: A fast global search bar querying across patients, leads, and doctors, coupled with a dedicated printable CSS layout (`@media print`) for daily clinic doctor rosters.

### 12. Two-factor authentication
- **Why deferred**: Deferred to prevent added login friction for patients during MVP booking while relying on 15-minute account lockout, token hashing, and role guards for security.
- **What it would involve**: Implementing TOTP (Time-based One-Time Password) using authenticator apps, generating QR setup codes, backup recovery codes, and adding a second challenge step during sign-in.

### 13. Error monitoring and a CI pipeline
- **Why deferred**: Deferred to keep local development frictionless and avoid third-party external service dependencies during initial repository buildout.
- **What it would involve**: Integrating Sentry or Datadog for runtime error tracking, and creating continuous integration workflows running automated typecheck, linting, Vitest tests, and build verification on pull requests.

---

## Out of scope

### 1. Real SMS and WhatsApp sending
- **Why deferred**: Out of scope because MedConsults is a single-clinic demonstration project where email notifications and console fallbacks fully demonstrate communication architecture without recurring telephony gateway costs.
- **What it would involve**: Contract agreements and API integration with telephony providers (e.g. Twilio or Gupshup), DLT registration compliance in India, template approvals, and webhook delivery status tracking.

### 2. Online payments
- **Why deferred**: Out of scope because the clinic operates strictly on an in-person "Pay at clinic" model upon reception check-in, avoiding payment gateway overhead and transaction disputes.
- **What it would involve**: Payment gateway SDK integration (e.g. Razorpay or Stripe), order creation, webhook verification, refund state handling, and automated invoice/receipt generation.

### 3. Video consultations
- **Why deferred**: Out of scope as MedConsults is designed specifically for verified in-person physical clinical examinations at the Bandra West facility.
- **What it would involve**: WebRTC signaling server infrastructure, video provider integration (e.g. Twilio Video, Daily, or Agora), camera/microphone permission handling, and telehealth consent agreements.

### 4. Government health ID integrations
- **Why deferred**: Out of scope to avoid complex regulatory accreditation, sandbox certification, and legal data sharing obligations for a demonstration portfolio project.
- **What it would involve**: Ayushman Bharat Digital Mission (ABDM) / ABHA sandbox certification, M1/M2/M3 milestone compliance, cryptographic health record exchange protocols, and government gateway integrations.

### 5. E-prescriptions
- **Why deferred**: Out of scope because the platform focuses on consultation notes and appointment workflow rather than pharmacy inventory or statutory digital drug prescribing.
- **What it would involve**: Comprehensive pharmaceutical drug master database, dosage calculators, drug interaction contraindication alerts, digital doctor signature signing, and pharmacy fulfillment routing.

### 6. Multiple clinics
- **Why deferred**: Out of scope because MedConsults is intentionally architected as a dedicated, single-facility clinic CRM in Bandra West, Mumbai, rather than a multi-tenant hospital chain aggregator.
- **What it would involve**: Multi-tenant database tenancy, organization and branch hierarchy data models, cross-branch doctor scheduling, inventory transfers, and clinic-scoped role authorization.
