# MedConsults CRM - API Specification

Base Path: `/api/v1`  
Protocol: `HTTP/REST (JSON)`  
Authentication: `Authorization: Bearer <accessToken>` (15-minute access JWT)  
Session Cookie: `refreshToken` (HttpOnly, Secure in production, SameSite=Strict, Path=/api/v1/auth, 7-day lifespan)  
Password Hashing: `bcryptjs` (cost factor 12)  
Token Security: SHA-256 for opaque random tokens (verification, reset, refresh); `timingSafeEqual` comparison

---

## Global Response Formats

### Standard Success Response
```json
{
  "success": true,
  "data": { ... }
}
```

### Standard Error Response
```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human readable description",
    "fields": {
      "fieldName": "Specific validation failure message"
    }
  }
}
```

### Standard Error Codes
| HTTP Status | Code | Meaning |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Schema validation failure (includes `fields` object) |
| 400 | `INVALID_REQUEST` | Business rule or token consumption failure |
| 401 | `UNAUTHORIZED` | Missing, expired, or invalid credentials |
| 401 | `TOKEN_EXPIRED` | Access JWT has expired |
| 401 | `TOKEN_INVALID` | Malformed or tampered token |
| 401 | `REFRESH_TOKEN_INVALID` | Invalid refresh token or token reuse detected |
| 403 | `FORBIDDEN` | Insufficient role permissions or blocked account |
| 403 | `EMAIL_NOT_VERIFIED` | Patient email address must be verified prior to booking |
| 404 | `NOT_FOUND` | Resource not found (also returned on wrong-owner access) |
| 409 | `CONFLICT` | Resource identifier already in use (e.g. duplicate email) |
| 423 | `ACCOUNT_LOCKED` | Account locked for 15 minutes due to 5 consecutive login failures |
| 429 | `RATE_LIMIT_EXCEEDED` | Request frequency limit exceeded |
| 500 | `INTERNAL_ERROR` | Unexpected server failure |

---

## Authentication Endpoints (`/api/v1/auth`)

### 1. Patient Registration (`POST /auth/register`)
- **Description**: Registers a new patient account, generates a linked Patient CRM record with a unique `patientCode`, and dispatches an email verification token.
- **Auth**: Public
- **Rate Limit**: 10 failed requests per minute per IP.
- **Request Body**:
```json
{
  "name": "Aarav Sharma",
  "email": "aarav.sharma@example.com",
  "phone": "+919820112233",
  "password": "SecurePassword123!"
}
```
- **Responses**:
  - `201 Created`:
    ```json
    {
      "success": true,
      "data": {
        "message": "Registration successful. Please check your email to verify your account.",
        "user": {
          "_id": "673b22e18d6a36bc6ad5021a",
          "name": "Aarav Sharma",
          "email": "aarav.sharma@example.com",
          "role": "patient",
          "emailVerified": false,
          "status": "active"
        }
      }
    }
    ```
  - `400 Bad Request` (`VALIDATION_ERROR`): Invalid format, weak password, or missing required fields.
  - `409 Conflict` (`CONFLICT`): An account with this email address already exists.
  - `429 Too Many Requests` (`RATE_LIMIT_EXCEEDED`): Rate limit exceeded.

---

### 2. Doctor Registration (`POST /auth/register-doctor`)
- **Description**: Registers a doctor profile. The user account is set to `status: pending` and the doctor record to `approvalStatus: pending` until reviewed by an administrator.
- **Auth**: Public
- **Request Body**:
```json
{
  "name": "Dr. Ananya Rao",
  "email": "dr.ananya@example.com",
  "phone": "+919820199999",
  "password": "DoctorPassword123!",
  "specialty": "Cardiology",
  "qualifications": ["MBBS", "MD Cardiology"],
  "registrationNo": "MMC-2015-8849",
  "experienceYears": 12,
  "consultationFee": 1000,
  "clinicRoom": "Room 204",
  "bio": "Senior Cardiologist specializing in preventive heart care.",
  "languages": ["English", "Hindi", "Marathi"]
}
```
- **Responses**:
  - `201 Created`: Doctor created in pending state.
  - `400 Bad Request` (`VALIDATION_ERROR`): Validation errors in fields.
  - `409 Conflict` (`CONFLICT`): Email already exists.

---

### 3. Verify Email (`POST /auth/verify-email`)
- **Description**: Validates and consumes the 48-byte opaque verification token, setting `emailVerified = true`.
- **Auth**: Public
- **Request Body**:
```json
{
  "token": "7a9f82d1c68e4a90875e6d23fb410c5a..."
}
```
- **Responses**:
  - `200 OK`:
    ```json
    {
      "success": true,
      "data": {
        "message": "Email verified successfully."
      }
    }
    ```
  - `400 Bad Request` (`INVALID_REQUEST`): Token is invalid, expired (>15 minutes), or already consumed.

---

### 4. Resend Verification Email (`POST /auth/resend-verification`)
- **Description**: Issues a fresh verification link if the account exists and is unverified. Enforces a strict 60-second cooldown per user.
- **Auth**: Public
- **Rate Limit**: Sensitive endpoint limit (5 per 15 min per IP) + 60-second per-user cooldown.
- **Request Body**:
```json
{
  "email": "aarav.sharma@example.com"
}
```
- **Responses**:
  - `200 OK`:
    ```json
    {
      "success": true,
      "data": {
        "message": "If that email is registered and unverified, a verification email has been sent."
      }
    }
    ```
  - `429 Too Many Requests` (`RATE_LIMIT_EXCEEDED`): Attempted before 60 seconds have elapsed.

---

### 5. Login (`POST /auth/login`)
- **Description**: Authenticates user via email and password. Returns a 15-minute access JWT in JSON and sets a sliding 30-day (`REFRESH_TOKEN_DAYS`, default 30) rotated refresh token in an HttpOnly, Secure, SameSite=Strict cookie scoped to `/api/v1/auth`.
- **Auth**: Public
- **Business Rules**:
  - Failed logins are incremented on incorrect password.
  - On the 5th consecutive failure, the account is locked for 15 minutes (`423 ACCOUNT_LOCKED`) and an audit log entry is written.
  - Successful login resets the failure counter.
  - Maximum of 10 concurrent active refresh sessions per user, evicting the least recently used (LRU) session on the 11th login.
  - Blocked users receive `403 FORBIDDEN`.
- **Request Body**:
```json
{
  "email": "aarav.sharma@example.com",
  "password": "SecurePassword123!"
}
```
- **Responses**:
  - `200 OK`:
    ```json
    {
      "success": true,
      "data": {
        "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
        "user": {
          "_id": "673b22e18d6a36bc6ad5021a",
          "name": "Aarav Sharma",
          "email": "aarav.sharma@example.com",
          "role": "patient",
          "emailVerified": false,
          "status": "active"
        }
      }
    }
    ```
  - `401 Unauthorized` (`UNAUTHORIZED`): Generic `"Invalid email or password."` message.
  - `403 Forbidden` (`FORBIDDEN`): Account is blocked.
  - `423 Locked` (`ACCOUNT_LOCKED`): Account is locked due to 5 failed attempts.

---

### 6. Refresh Token (`POST /auth/refresh`)
- **Description**: Reads the HttpOnly `refreshToken` cookie, rotates the token with a sliding 30-day validity window (`REFRESH_TOKEN_DAYS`, default 30), renews the cookie, and returns a fresh access JWT.
- **Auth**: Public (Cookie-based session)
- **Business Rules**:
  - **Sliding Expiry**: Each successful refresh resets the refresh token lifetime for `REFRESH_TOKEN_DAYS` (default 30 days) and caps active sessions at 10 (LRU).
  - **Benign Race Grace Window (`REFRESH_GRACE_SECONDS`, default 15s)**: If an immediately previous refresh token is presented within the grace window (e.g., React StrictMode double mounts, concurrent multi-tab refreshes, or rapid reloads), the server returns a fresh access token for the active session without revoking sessions or setting a duplicate cookie.
  - **Token Reuse Revocation**: If a rotated refresh token is presented outside the grace window, all active sessions for that user are immediately revoked, an audit log entry (`LOGOUT_ALL_REVOKE`) is recorded, and `401 REFRESH_TOKEN_INVALID` is returned with the cookie cleared.
- **Responses**:
  - `200 OK`:
    ```json
    {
      "success": true,
      "data": {
        "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
      }
    }
    ```
  - `401 Unauthorized` (`REFRESH_TOKEN_INVALID`): Invalid refresh token or token reuse detected outside grace window.

---

### 7. Logout (`POST /auth/logout`)
- **Description**: Clears the `refreshToken` cookie and removes the active session's hash from the database.
- **Auth**: Any active session
- **Responses**:
  - `200 OK`:
    ```json
    {
      "success": true,
      "data": {
        "message": "Logged out successfully."
      }
    }
    ```

---

### 8. Forgot Password (`POST /auth/forgot-password`)
- **Description**: Dispatches a 15-minute single-use password reset email.
- **Auth**: Public
- **Business Rules**:
  - Returns identical generic 200 message regardless of whether the email exists to prevent user enumeration.
- **Request Body**:
```json
{
  "email": "aarav.sharma@example.com"
}
```
- **Responses**:
  - `200 OK`:
    ```json
    {
      "success": true,
      "data": {
        "message": "If that email is registered, a password reset link has been sent."
      }
    }
    ```

---

### 9. Reset Password (`POST /auth/reset-password`)
- **Description**: Consumes the reset token, updates the password hash, and revokes all active refresh sessions for that user.
- **Auth**: Public
- **Request Body**:
```json
{
  "token": "7a9f82d1c68e4a90875e6d23fb410c5a...",
  "password": "NewStrongPassword456!"
}
```
- **Responses**:
  - `200 OK`:
    ```json
    {
      "success": true,
      "data": {
        "message": "Password reset successfully. Please log in with your new password."
      }
    }
    ```
  - `400 Bad Request` (`INVALID_REQUEST`): Token is invalid, expired, or already consumed.

---

### 9b. Demo Account Login (`POST /auth/demo-login`)
- **Description**: Authenticates as a pre-seeded demo account for rapid portfolio workflow evaluation without entering passwords. Disabled by default; returns `404 NOT_FOUND` when `DEMO_MODE` environment variable is `false`. Strictly maps the requested `role` to fixed seed emails (`patient@medconsults.example`, `dr1@medconsults.example`, `staff@medconsults.example`, `admin@medconsults.example`) and never accepts an email address from the client request. Issues standard 15-minute access JWT in JSON, sets a 7-day rotated refresh token in an HttpOnly cookie, and writes an audit log entry.
- **Safety Restriction**: Demo mode must only be enabled on deployments that contain purely fictional demonstration data.
- **Auth**: Public
- **Rate Limit**: 10 requests per minute per IP.
- **Request Body**:
```json
{
  "role": "patient"
}
```
- **Responses**:
  - `200 OK`:
    ```json
    {
      "success": true,
      "data": {
        "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
        "user": {
          "_id": "673b22e18d6a36bc6ad5021a",
          "name": "Aarav Sharma",
          "email": "patient@medconsults.example",
          "role": "patient",
          "emailVerified": true,
          "status": "active"
        }
      }
    }
    ```
  - `400 Bad Request` (`VALIDATION_ERROR`): Role is missing or not one of `patient`, `doctor`, `staff`, `admin`.
  - `403 Forbidden` (`FORBIDDEN`): Seeded demo account is blocked.
  - `404 Not Found` (`NOT_FOUND`): Demo mode is disabled (`DEMO_MODE=false`) or seeded account does not exist in the database.
  - `429 Too Many Requests` (`RATE_LIMIT_EXCEEDED`): Exceeded 10 requests per minute.

---

## User Profile Endpoints (`/api/v1/users`)

### 10. Get Current Profile (`GET /users/me`)
- **Description**: Returns the authenticated user's own profile details.
- **Auth**: `Authorization: Bearer <accessToken>`
- **Responses**:
  - `200 OK`:
    ```json
    {
      "success": true,
      "data": {
        "user": {
          "_id": "673b22e18d6a36bc6ad5021a",
          "name": "Aarav Sharma",
          "email": "aarav.sharma@example.com",
          "phone": "+919820112233",
          "role": "patient",
          "emailVerified": true,
          "status": "active"
        }
      }
    }
    ```
  - `401 Unauthorized` (`UNAUTHORIZED`): Missing or invalid Bearer token.
  - `403 Forbidden` (`FORBIDDEN`): User account is blocked.

---

### 11. Update Current Profile (`PATCH /users/me`)
- **Description**: Updates the authenticated user's own `name` and/or `phone`. If the user is a patient, synchronizes these updates with the linked Patient record.
- **Auth**: `Authorization: Bearer <accessToken>`
- **Request Body**:
```json
{
  "name": "Aarav Sharma",
  "phone": "+919820112244"
}
```
- **Responses**:
  - `200 OK`: Updated user profile.
  - `400 Bad Request` (`VALIDATION_ERROR`): Invalid format or disallowed properties passed.
  - `401 Unauthorized` (`UNAUTHORIZED`): Missing or invalid token.

---

### 12. List Users (`GET /users`)
- **Description**: Retrieves a paginated list of clinic users with optional filters for role, status, and text search.
- **Auth**: `Authorization: Bearer <accessToken>` (Admin only)
- **Query Parameters**:
  - `role`: Filter by user role (`patient`, `doctor`, `staff`, `admin`)
  - `status`: Filter by user status (`active`, `pending`, `blocked`)
  - `q`: Search query matching against name, email, or phone
  - `page`: Page number (default: 1)
  - `limit`: Items per page (default: 20, max: 100)
- **Responses**:
  - `200 OK`:
    ```json
    {
      "success": true,
      "data": {
        "users": [
          {
            "_id": "673b22e18d6a36bc6ad5021a",
            "name": "Pooja Sawant",
            "email": "staff@medconsults.example",
            "phone": "+919820011001",
            "role": "staff",
            "status": "active",
            "emailVerified": true,
            "createdAt": "2026-11-18T10:00:00.000Z"
          }
        ],
        "pagination": {
          "total": 1,
          "page": 1,
          "limit": 20,
          "totalPages": 1
        }
      }
    }
    ```
  - `401 Unauthorized` (`UNAUTHORIZED`): Missing or invalid token.
  - `403 Forbidden` (`FORBIDDEN`): Requester is not an administrator.

---

### 13. Create Staff or Admin User (`POST /users`)
- **Description**: Creates a staff or administrator user account with a randomly generated initial password, provisions a password reset token, and dispatches a setup email.
- **Auth**: `Authorization: Bearer <accessToken>` (Admin only)
- **Request Body**:
```json
{
  "name": "Sunil Gavaskar",
  "email": "sunil.g@medconsults.example",
  "phone": "+919820123456",
  "role": "staff"
}
```
- **Responses**:
  - `201 Created`: Created user object (passwords and token hashes omitted).
  - `400 Bad Request` (`VALIDATION_ERROR`): Invalid format or disallowed role (only `staff` or `admin` allowed).
  - `401 Unauthorized` (`UNAUTHORIZED`): Missing or invalid token.
  - `403 Forbidden` (`FORBIDDEN`): Requester is not an administrator.
  - `409 Conflict` (`CONFLICT`): An account with this email address already exists.

---

### 14. Update User (`PATCH /users/:id`)
- **Description**: Updates a user's name, phone number, or role. Prevents administrators from demoting their own role.
- **Auth**: `Authorization: Bearer <accessToken>` (Admin only)
- **Request Body**:
```json
{
  "name": "Sunil Gavaskar Updated",
  "phone": "+919820999988",
  "role": "staff"
}
```
- **Responses**:
  - `200 OK`: Updated user profile.
  - `400 Bad Request` (`VALIDATION_ERROR`): Validation failure.
  - `401 Unauthorized` (`UNAUTHORIZED`): Missing or invalid token.
  - `403 Forbidden` (`CANNOT_SELF_DEMOTE`): Administrator attempting to modify their own role.
  - `404 Not Found` (`NOT_FOUND`): User ID does not exist or has been soft-deleted.

---

### 15. Block User (`POST /users/:id/block`)
- **Description**: Sets the user status to `blocked` and immediately revokes all active session refresh tokens. Prevents administrators from blocking themselves.
- **Auth**: `Authorization: Bearer <accessToken>` (Admin only)
- **Responses**:
  - `200 OK`:
    ```json
    {
      "success": true,
      "data": {
        "message": "User blocked successfully and all active sessions revoked."
      }
    }
    ```
  - `401 Unauthorized` (`UNAUTHORIZED`): Missing or invalid token.
  - `403 Forbidden` (`FORBIDDEN`): Administrator attempting to block their own account.
  - `404 Not Found` (`NOT_FOUND`): User not found.

---

### 16. Unblock User (`POST /users/:id/unblock`)
- **Description**: Restores a blocked user account to `active` status.
- **Auth**: `Authorization: Bearer <accessToken>` (Admin only)
- **Responses**:
  - `200 OK`: Confirmation message.
  - `401 Unauthorized` (`UNAUTHORIZED`): Missing or invalid token.
  - `403 Forbidden` (`FORBIDDEN`): Requester is not an administrator.
  - `404 Not Found` (`NOT_FOUND`): User not found.

---

## Doctors Endpoints (`/api/v1/doctors`)

### 17. List Approved Doctors (`GET /doctors`)
- **Description**: Public directory of approved doctors. Online status is derived from a heartbeat received within the last 2 minutes or the doctor's manual presence toggle. Email, phone, and internal security fields are never exposed.
- **Auth**: Public (Rate-limited)
- **Query Parameters**:
  - `specialty`: Filter by clinical specialty
  - `q`: Search query matching doctor name, bio, or specialty
  - `availableToday`: Boolean (`true` or `false`) to filter doctors holding scheduled availability on current weekday in Asia/Kolkata
  - `page`: Page number (default: 1)
  - `limit`: Items per page (default: 20, max: 100)
- **Responses**:
  - `200 OK`: Paginated list of approved doctors.
  - `429 Too Many Requests` (`RATE_LIMIT_EXCEEDED`): Rate limit exceeded on public doctor directory.

---

### 18. Get Doctor by ID (`GET /doctors/:id`)
- **Description**: Public profile of an approved doctor. Returns 404 if the doctor is pending, blocked, or soft-deleted.
- **Auth**: Public (Rate-limited)
- **Responses**:
  - `200 OK`: Public doctor profile data.
  - `404 Not Found` (`NOT_FOUND`): Doctor not found or not approved.

---

### 19. Get Available Appointment Slots (`GET /doctors/:id/slots`)
- **Description**: Calculates available appointment slots for a doctor on a specific date in the Asia/Kolkata timezone. Computes slots from weekly availability sessions, minus blocked dates, minus active appointments (booked, checked_in, in_consultation, completed), minus times that have already elapsed today.
- **Auth**: Public (Rate-limited)
- **Query Parameters**:
  - `date`: Target date in `YYYY-MM-DD` format (required; cannot be in past, cannot exceed 30 days ahead)
- **Responses**:
  - `200 OK`:
    ```json
    {
      "success": true,
      "data": {
        "doctorId": "673b22e18d6a36bc6ad5021a",
        "date": "2026-11-20",
        "slotMinutes": 15,
        "slots": [
          {
            "start": "2026-11-20T03:30:00.000Z",
            "end": "2026-11-20T03:45:00.000Z",
            "time": "09:00"
          }
        ]
      }
    }
    ```
  - `400 Bad Request` (`INVALID_REQUEST`): Past date, invalid date format, or date exceeds 30-day window.
  - `404 Not Found` (`NOT_FOUND`): Doctor not found or not approved.

---

### 20. Get Own Doctor Profile (`GET /doctors/me`)
- **Description**: Doctor retrieves their own profile and availability configuration.
- **Auth**: `Authorization: Bearer <accessToken>` (Doctor only)
- **Responses**:
  - `200 OK`: Full doctor document.
  - `401 Unauthorized` (`UNAUTHORIZED`): Missing or invalid token.
  - `403 Forbidden` (`FORBIDDEN`): Requester is not a doctor.
  - `404 Not Found` (`NOT_FOUND`): Doctor profile not found.

---

### 21. Update Own Doctor Profile (`PATCH /doctors/me`)
- **Description**: Doctor updates bio, qualifications, spoken languages, consultation fee, or clinic room number.
- **Auth**: `Authorization: Bearer <accessToken>` (Doctor only)
- **Request Body**:
```json
{
  "bio": "Senior Consultant with focus on clinical cardiology.",
  "consultationFee": 1500,
  "clinicRoom": "Room 101-B"
}
```
- **Responses**:
  - `200 OK`: Updated doctor profile.
  - `400 Bad Request` (`VALIDATION_ERROR`): Validation errors.
  - `401 Unauthorized` (`UNAUTHORIZED`): Missing or invalid token.
  - `403 Forbidden` (`FORBIDDEN`): Requester is not a doctor.

---

### 22. Update Weekly Availability (`PUT /doctors/me/availability`)
- **Description**: Doctor configures weekly recurring session times, slot duration (10, 15, 20, or 30 minutes), and blocked dates. Validates that sessions on the same day do not overlap.
- **Auth**: `Authorization: Bearer <accessToken>` (Doctor only)
- **Request Body**:
```json
{
  "slotMinutes": 15,
  "weeklyAvailability": [
    {
      "dayOfWeek": 1,
      "slots": [
        { "start": "09:00", "end": "13:00" },
        { "start": "16:00", "end": "20:00" }
      ]
    }
  ],
  "blockedDates": []
}
```
- **Responses**:
  - `200 OK`: Updated doctor document.
  - `400 Bad Request` (`VALIDATION_ERROR`): Overlapping availability sessions, invalid times, or unsupported slot length.

---

### 23. Update Doctor Online Presence (`PATCH /doctors/me/online`)
- **Description**: Doctor manually toggles active clinical presence.
- **Auth**: `Authorization: Bearer <accessToken>` (Doctor only)
- **Request Body**:
```json
{
  "isOnline": true
}
```
- **Responses**:
  - `200 OK`: Updated presence status and `lastSeenAt` timestamp.

---

### 24. Record Doctor Heartbeat (`POST /doctors/me/heartbeat`)
- **Description**: Lightweight heartbeat endpoint called periodically by the doctor dashboard to keep online status fresh.
- **Auth**: `Authorization: Bearer <accessToken>` (Doctor only)
- **Responses**:
  - `200 OK`: Updated `lastSeenAt` timestamp.

---

### 24b. Clinicians Directory for Staff and Admin (`GET /doctors/directory`)
- **Description**: Clinical directory of all approved specialists with live online status, direct phone and email contact details, assigned clinic room, consultation fee, and today's on-duty shift schedule.
- **Auth**: `Authorization: Bearer <accessToken>` (Staff or Admin)
- **Query Parameters**:
  - `status`: Optional filter by presence status (`online`, `on_duty`, `offline`)
  - `specialty`: Optional filter by medical specialty
  - `q`: Search query matching doctor name, phone, email, room, or registration number
- **Responses**:
  - `200 OK`:
    ```json
    {
      "success": true,
      "data": {
        "doctors": [
          {
            "_id": "673b22e18d6a36bc6ad5021a",
            "name": "Dr. Tapas",
            "email": "dr1@gmail.com",
            "phone": "+919820100001",
            "specialty": "Cardiology",
            "qualifications": ["MBBS", "MD (Medicine)", "DM (Cardiology)"],
            "registrationNo": "MMC-DEMO-2010-001",
            "experienceYears": 15,
            "languages": ["English", "Hindi", "Marathi"],
            "consultationFee": 1200,
            "clinicRoom": "Room 101",
            "isOnline": true,
            "onDutyToday": true,
            "shiftHours": "09:00 - 13:00, 16:00 - 20:00"
          }
        ],
        "stats": {
          "total": 7,
          "onlineCount": 5,
          "onDutyCount": 7,
          "offDutyCount": 0
        }
      }
    }
    ```
  - `401 Unauthorized` (`UNAUTHORIZED`): Missing or invalid token.
  - `403 Forbidden` (`FORBIDDEN`): Requester is not staff or admin.

---

### 25. List All Doctors for Administration (`GET /doctors/admin/list`)
- **Description**: Admin directory of all doctors across all approval statuses (`pending`, `approved`, `blocked`), populated with linked user credentials.
- **Auth**: `Authorization: Bearer <accessToken>` (Admin only)
- **Query Parameters**:
  - `approvalStatus`: Filter by approval status
  - `specialty`: Filter by specialty
  - `q`: Search query matching doctor or user details
  - `online`: `true` | `false` (optional). `true` returns doctors with `isOnline: true` and a heartbeat (`lastSeenAt`) within the last 2 minutes; `false` returns every other doctor. Applied server-side so pagination totals stay correct.
  - `page`: Page number (default: 1)
  - `limit`: Items per page (default: 20, max: 100)
- **Responses**:
  - `200 OK`: Paginated list of doctors with user metadata (includes `isOnline` and `lastSeenAt`; never clinical data).
  - `400 Bad Request` (`VALIDATION_ERROR`): Invalid filter value (for example `online=yes`).
  - `401 Unauthorized` (`UNAUTHORIZED`): Missing or invalid token.
  - `403 Forbidden` (`FORBIDDEN`): Requester is not an administrator.

---

### 26. List Pending Doctor Registrations (`GET /doctors/admin/pending`)
- **Description**: Retrieves all doctor applications currently in `pending` approval status.
- **Auth**: `Authorization: Bearer <accessToken>` (Admin only)
- **Responses**:
  - `200 OK`: List of pending doctors.
  - `403 Forbidden` (`FORBIDDEN`): Requester is not an administrator.

---

### 27. Approve Doctor Registration (`POST /doctors/:id/approve`)
- **Description**: Approves doctor profile, activates linked user account, and writes an audit log entry. When the doctor was previously `blocked`, this call acts as **unblock**: access is restored and the audit action is `DOCTOR_UNBLOCKED` instead of `DOCTOR_APPROVED`.
- **Auth**: `Authorization: Bearer <accessToken>` (Admin only)
- **Request Body** (optional):
  ```json
  { "reason": "Registration number verified with the medical council" }
  ```
  - `reason`: optional plain text, trimmed, max 500 characters. Stored only in the audit log entry `meta.reason`; never on the doctor or user record and never returned in this response. Blank values are ignored. Unknown fields are rejected.
- **Responses**:
  - `200 OK`: Success message (`Doctor approved successfully...` or `Doctor unblocked successfully...`) and doctor document.
  - `400 Bad Request` (`VALIDATION_ERROR`): `reason` longer than 500 characters or unknown body fields.
  - `401 Unauthorized` (`UNAUTHORIZED`): Missing or invalid token.
  - `403 Forbidden` (`FORBIDDEN`): Requester is not an administrator.
  - `404 Not Found` (`NOT_FOUND`): Doctor not found.

---

### 28. Block Doctor (`POST /doctors/:id/block`)
- **Description**: Blocks doctor profile, sets linked user account status to `blocked`, revokes all active session tokens, and writes an audit log entry (`DOCTOR_BLOCKED`).
- **Auth**: `Authorization: Bearer <accessToken>` (Admin only)
- **Request Body** (optional): `{ "reason": "..." }`, same rules as approve (trimmed plain text, max 500 characters, stored only in audit `meta.reason`).
- **Responses**:
  - `200 OK`: Success message and blocked doctor document.
  - `400 Bad Request` (`VALIDATION_ERROR`): `reason` longer than 500 characters or unknown body fields.
  - `401 Unauthorized` (`UNAUTHORIZED`): Missing or invalid token.
  - `403 Forbidden` (`FORBIDDEN`): Requester is not an administrator.
  - `404 Not Found` (`NOT_FOUND`): Doctor not found.

---

## Patients Endpoints (`/api/v1/patients`)

### 29. Get Own Patient Record (`GET /patients/me`)
- **Description**: Retrieves the authenticated patient's own CRM patient record.
- **Auth**: `Authorization: Bearer <accessToken>` (Patient only)
- **Responses**:
  - `200 OK`: Patient document.
  - `401 Unauthorized` (`UNAUTHORIZED`): Missing or invalid token.
  - `403 Forbidden` (`FORBIDDEN`): Requester is not a patient.
  - `404 Not Found` (`NOT_FOUND`): Patient record not found.

---

### 30. List Patients (`GET /patients`)
- **Description**: Paginated directory of patient CRM records with text search and status/source filters.
- **Auth**: `Authorization: Bearer <accessToken>` (Staff and Admin only)
- **Query Parameters**:
  - `q`: Search string matching patient name, phone, email, or patient code
  - `status`: Filter by patient status (`active`, `inactive`, `blocked`)
  - `source`: Filter by acquisition source (`walk_in`, `website`, `referral`, `phone`)
  - `assignedStaffId`: Filter by assigned staff member ID
  - `page`: Page number (default: 1)
  - `limit`: Items per page (default: 20, max: 100)
- **Responses**:
  - `200 OK`: Paginated list of patients.
  - `401 Unauthorized` (`UNAUTHORIZED`): Missing or invalid token.
  - `403 Forbidden` (`FORBIDDEN`): Requester is not staff or admin.

---

### 31. Create Patient CRM Record (`POST /patients`)
- **Description**: Registers a patient CRM record without login credentials. Generates a unique `patientCode` in the format `P-<TIMESTAMP>-<RANDOM>` and stores WhatsApp opt-in consent as a boolean with timestamp. Logs an activity and audit log entry.
- **Auth**: `Authorization: Bearer <accessToken>` (Staff and Admin only)
- **Request Body**:
```json
{
  "name": "Ramesh Gupta",
  "phone": "+919820334455",
  "email": "ramesh.gupta@medconsults.example",
  "dob": "1985-04-12",
  "gender": "male",
  "source": "walk_in",
  "status": "active",
  "whatsappOptIn": true
}
```
- **Responses**:
  - `201 Created`: Created patient record.
  - `400 Bad Request` (`VALIDATION_ERROR`): Validation errors.
  - `401 Unauthorized` (`UNAUTHORIZED`): Missing or invalid token.
  - `403 Forbidden` (`FORBIDDEN`): Requester lacks permission.

---

### 32. Get Patient Details (`GET /patients/:id`)
- **Description**: Retrieves patient contact and demographic details. Accessible to staff, admin, and treating doctors with an appointment. If a doctor has no appointment with the patient, returns 404 NOT_FOUND. Never exposes clinical notes or diagnosis.
- **Auth**: `Authorization: Bearer <accessToken>` (Staff, Admin, or treating Doctor)
- **Responses**:
  - `200 OK`: Patient record.
  - `404 Not Found` (`NOT_FOUND`): Patient not found or accessing doctor does not treat this patient.

---

### 33. Get Patient Interaction Timeline (`GET /patients/:id/timeline`)
- **Description**: Returns chronological activities and interaction history for a patient. Never exposes clinical notes or diagnosis.
- **Auth**: `Authorization: Bearer <accessToken>` (Staff, Admin, or treating Doctor)
- **Responses**:
  - `200 OK`: Patient timeline array of activities.
  - `404 Not Found` (`NOT_FOUND`): Patient not found or doctor does not treat this patient.

---

### 34. Update Patient (`PATCH /patients/:id`)
- **Description**: Updates contact and CRM fields of a patient record. Writes activity and audit log entries.
- **Auth**: `Authorization: Bearer <accessToken>` (Staff and Admin only)
- **Request Body**:
```json
{
  "phone": "+919988776611",
  "source": "referral",
  "whatsappOptIn": true
}
```
- **Responses**:
  - `200 OK`: Updated patient record.
  - `400 Bad Request` (`VALIDATION_ERROR`): Validation failure.
  - `404 Not Found` (`NOT_FOUND`): Patient not found.

---

### 35. Soft Delete Patient (`DELETE /patients/:id`)
- **Description**: Soft deletes a patient record (`isDeleted: true`, `deletedAt: Date`). Writes an audit log entry.
- **Auth**: `Authorization: Bearer <accessToken>` (Admin only)
- **Responses**:
  - `200 OK`: Soft deletion confirmation message.
  - `403 Forbidden` (`FORBIDDEN`): Requester is not an administrator.
  - `404 Not Found` (`NOT_FOUND`): Patient not found.

---

## Audit Logs Endpoints (`/api/v1/audit-logs`)

### 36. List System Audit Logs (`GET /audit-logs`)
- **Description**: Administrative security trail inspecting who viewed, modified, approved, or deleted resources.
- **Auth**: `Authorization: Bearer <accessToken>` (Admin only)
- **Query Parameters**:
  - `actor`: Actor user ID or search string
  - `action`: Specific audit action (e.g. `DOCTOR_APPROVED`, `PATIENT_VIEWED`, `USER_BLOCKED`)
  - `entityType`: Target entity model (e.g. `User`, `Doctor`, `Patient`)
  - `from`: ISO start timestamp
  - `to`: ISO end timestamp
  - `page`: Page number (default: 1)
  - `limit`: Items per page (default: 20, max: 100)
- **Responses**:
  - `200 OK`:
    ```json
    {
      "success": true,
      "data": {
        "auditLogs": [
          {
            "_id": "673b22e18d6a36bc6ad5021a",
            "actorId": {
              "_id": "673b22e18d6a36bc6ad50210",
              "name": "Admin User",
              "email": "admin@medconsults.example",
              "role": "admin"
            },
            "role": "admin",
            "action": "DOCTOR_APPROVED",
            "entityType": "Doctor",
            "entityId": "673b22e18d6a36bc6ad50220",
            "meta": {},
            "at": "2026-11-18T12:00:00.000Z"
          }
        ],
        "pagination": {
          "total": 1,
          "page": 1,
          "limit": 20,
          "totalPages": 1
        }
      }
    }
    ```
  - `401 Unauthorized` (`UNAUTHORIZED`): Missing or invalid token.
  - `403 Forbidden` (`FORBIDDEN`): Requester is not an administrator.

---

## Public Enquiries Endpoints (`/api/v1/public/enquiries`)

### 37. Submit Public Website Enquiry (`POST /public/enquiries`)
- **Description**: Public website enquiry submission. Automatically normalizes Indian phone numbers, protects against spam via honeypot field (`websiteUrl`), rate limits to 5 requests per hour per IP, and appends an activity note to existing open leads instead of creating duplicates.
- **Auth**: Public
- **Rate Limit**: 5 requests per hour per IP (`RATE_LIMIT_EXCEEDED`).
- **Request Body**:
```json
{
  "name": "Sunil Deshmukh",
  "phone": "+919820111222",
  "concern": "Need opinion for recurring chest tightness",
  "email": "sunil.d@example.com",
  "preferredSpecialty": "Cardiology",
  "websiteUrl": ""
}
```
- **Responses**:
  - `200 OK`:
    ```json
    {
      "success": true,
      "message": "Thank you for contacting MedConsults. Our care coordination team will reach out shortly."
    }
    ```
  - `400 Bad Request` (`VALIDATION_ERROR`): Name, phone, or concern validation failure.
  - `429 Too Many Requests` (`RATE_LIMIT_EXCEEDED`): IP rate limit exceeded.

---

## Leads Module Endpoints (`/api/v1/leads`)

### 38. List Leads (`GET /leads`)
- **Description**: Paginated listing of sales leads with filters for stage, source, assigned owner, date range, and text search query.
- **Auth**: `Authorization: Bearer <accessToken>` (Staff or Admin)
- **Query Parameters**:
  - `stage`: Lead stage (`new`, `contacted`, `consultation_booked`, `consulted`, `follow_up`, `closed`, `lost`)
  - `source`: Lead source (`website`, `walk_in`, `referral`, `phone`, `campaign`, `other`)
  - `ownerId`: User ID of assigned staff member
  - `q`: Text search query matching lead name, phone, or email
  - `from`: ISO start date
  - `to`: ISO end date
  - `page`: Page number (default: 1)
  - `limit`: Items per page (default: 20, max: 100)
- **Responses**:
  - `200 OK`:
    ```json
    {
      "success": true,
      "data": {
        "leads": [
          {
            "_id": "673b22e18d6a36bc6ad50301",
            "name": "Sunil Deshmukh",
            "phone": "+919820111222",
            "email": "sunil.d@example.com",
            "stage": "new",
            "source": "website",
            "interest": "Cardiology",
            "createdAt": "2026-11-19T10:00:00.000Z"
          }
        ],
        "pagination": {
          "total": 1,
          "page": 1,
          "limit": 20,
          "totalPages": 1
        }
      }
    }
    ```
  - `401 Unauthorized` (`UNAUTHORIZED`): Missing or invalid token.
  - `403 Forbidden` (`FORBIDDEN`): Role other than staff or admin.

---

### 39. Get Leads Kanban Board (`GET /leads/board`)
- **Description**: Grouped pipeline representation of leads across all active pipeline stages (default 7 stages plus custom stages), providing count per stage, the 20 newest cards per column, and `stageList` metadata.
- **Auth**: `Authorization: Bearer <accessToken>` (Staff or Admin)
- **Responses**:
  - `200 OK`:
    ```json
    {
      "success": true,
      "data": {
        "stages": {
          "new": { "count": 12, "cards": [ ... ] },
          "contacted": { "count": 8, "cards": [ ... ] }
        },
        "stageList": [
          { "key": "new", "title": "New", "dotColor": "#3FA396", "order": 0, "isSystem": true }
        ]
      }
    }
    ```

---

### 39a. List Pipeline Stages (`GET /leads/stages`)
- **Description**: Lists all active lead pipeline stages (built-in and custom) sorted by display order.
- **Auth**: `Authorization: Bearer <accessToken>` (Staff or Admin)
- **Responses**:
  - `200 OK`:
    ```json
    {
      "success": true,
      "data": {
        "stages": [
          { "_id": "...", "key": "new", "title": "New", "dotColor": "#3FA396", "order": 0, "isSystem": true },
          { "_id": "...", "key": "contacted", "title": "Contacted", "dotColor": "#0E7C86", "order": 1, "isSystem": true }
        ]
      }
    }
    ```

---

### 39b. Create Custom Pipeline Stage (`POST /leads/stages`)
- **Description**: Creates a new customizable stage in the leads pipeline.
- **Auth**: `Authorization: Bearer <accessToken>` (Staff or Admin)
- **Request Body**:
```json
{
  "title": "Insurance Verification",
  "dotColor": "#8B5CF6"
}
```
- **Responses**:
  - `201 Created`: Stage created.
  - `400 Bad Request` (`VALIDATION_ERROR`): Missing or invalid title / color.
  - `409 Conflict` (`CONFLICT`): A stage with this key already exists.

---

### 39c. Update Pipeline Stage (`PATCH /leads/stages/:id`)
- **Description**: Updates stage title, dotColor, or display order.
- **Auth**: `Authorization: Bearer <accessToken>` (Staff or Admin)
- **Request Body**:
```json
{
  "title": "Pre-consultation Review",
  "dotColor": "#0D9488"
}
```
- **Responses**:
  - `200 OK`: Updated stage object.
  - `404 Not Found` (`NOT_FOUND`): Stage does not exist.

---

### 39d. Delete Custom Pipeline Stage (`DELETE /leads/stages/:id`)
- **Description**: Soft deletes a custom pipeline stage. System default stages cannot be deleted. Stages containing active leads cannot be deleted until leads are moved.
- **Auth**: `Authorization: Bearer <accessToken>` (Staff or Admin)
- **Responses**:
  - `200 OK`: `{ "success": true, "data": { "message": "Stage deleted successfully." } }`
  - `400 Bad Request` (`INVALID_REQUEST`): Attempted deletion of default system stage.
  - `409 Conflict` (`CONFLICT`): Stage contains active leads.
  - `404 Not Found` (`NOT_FOUND`): Stage does not exist.

---

### 40. Create Lead (`POST /leads`)
- **Description**: Creates a new CRM lead. Automatically normalizes Indian phone numbers loosely and writes an activity record.
- **Auth**: `Authorization: Bearer <accessToken>` (Staff or Admin)
- **Request Body**:
```json
{
  "name": "Vikas Mehta",
  "phone": "9820334455",
  "email": "vikas.mehta@example.com",
  "source": "website",
  "interest": "Preventive Cardiac Checkup"
}
```
- **Responses**:
  - `201 Created`: Lead entity with normalized phone `+919820334455` and stage `new`.
  - `400 Bad Request` (`VALIDATION_ERROR`): Invalid input format.

---

### 41. Get Lead by ID (`GET /leads/:id`)
- **Description**: Fetches single lead details including owner and linked patient records.
- **Auth**: `Authorization: Bearer <accessToken>` (Staff or Admin)
- **Responses**:
  - `200 OK`: Lead entity.
  - `404 Not Found` (`NOT_FOUND`): Lead not found or soft deleted.

---

### 42. Update Lead (`PATCH /leads/:id`)
- **Description**: Updates lead details (name, phone, email, interest, source, owner). Normalizes phone if updated.
- **Auth**: `Authorization: Bearer <accessToken>` (Staff or Admin)
- **Request Body**:
```json
{
  "interest": "Comprehensive Cardiology + TMT",
  "ownerId": "673b22e18d6a36bc6ad50210"
}
```
- **Responses**:
  - `200 OK`: Updated lead entity.
  - `404 Not Found` (`NOT_FOUND`): Lead not found.

---

### 43. Change Lead Stage (`POST /leads/:id/stage`)
- **Description**: Moves lead between stages on the pipeline board. Any transition between stages is permitted. Moving to `lost` strictly requires `lostReason`. Every stage move creates an `Activity` record with actor, from, and to details.
- **Auth**: `Authorization: Bearer <accessToken>` (Staff or Admin)
- **Request Body**:
```json
{
  "stage": "lost",
  "lostReason": "Selected a hospital closer to home"
}
```
- **Responses**:
  - `200 OK`: Updated lead entity.
  - `400 Bad Request` (`INVALID_REQUEST`): Missing `lostReason` when transitioning to `lost`.
  - `404 Not Found` (`NOT_FOUND`): Lead not found.

---

### 44. Convert Lead to Patient (`POST /leads/:id/convert`)
- **Description**: Converts lead into a Patient CRM record. If a patient with matching phone or email exists, links to that patient; otherwise generates a new Patient with a unique `patientCode`. Links `patientId` on lead, marks lead stage `closed`, and sets `leadId` on activity trail. Returns the patient record. Converting twice returns `409 CONFLICT`.
- **Auth**: `Authorization: Bearer <accessToken>` (Staff or Admin)
- **Responses**:
  - `200 OK`: `{ "success": true, "data": { "patient": { ... } } }`
  - `404 Not Found` (`NOT_FOUND`): Lead not found.
  - `409 Conflict` (`CONFLICT`): Lead has already been converted to a patient.

---

### 45. Soft Delete Lead (`DELETE /leads/:id`)
- **Description**: Soft deletes a lead (`isDeleted: true`).
- **Auth**: `Authorization: Bearer <accessToken>` (Admin only)
- **Responses**:
  - `200 OK`: Soft deletion confirmation.
  - `403 Forbidden` (`FORBIDDEN`): Staff receives 403 Forbidden.
  - `404 Not Found` (`NOT_FOUND`): Lead not found.

---

## Appointments Module Endpoints (`/api/v1/appointments`)

### 46. Book Appointment (`POST /appointments`)
- **Description**: Books an appointment slot. Patients book for themselves; staff and admin book for any patient (`patientId` required). Validates that doctor is approved, start time is a computed free slot, in future within 30 days. Patients with unverified email get `403 EMAIL_NOT_VERIFIED`. Overlapping active appointments return `409 CONFLICT`. Assigns atomic `tokenNumber` from daily doctor counter and short `appointmentCode`. Sends confirmation email and writes activity.
- **Auth**: `Authorization: Bearer <accessToken>` (Patient, Staff, Admin)
- **Rate Limit**: 20 requests per minute per user.
- **Request Body**:
```json
{
  "doctorId": "673b22e18d6a36bc6ad50220",
  "start": "2026-11-20T09:00:00+05:30",
  "reason": "Routine hypertension checkup",
  "patientId": "673b22e18d6a36bc6ad50230"
}
```
- **Responses**:
  - `201 Created`:
    ```json
    {
      "success": true,
      "data": {
        "appointment": {
          "_id": "673b22e18d6a36bc6ad50401",
          "appointmentCode": "APT-7K9M2Q3X",
          "tokenNumber": 4,
          "status": "booked",
          "start": "2026-11-20T03:30:00.000Z",
          "end": "2026-11-20T03:45:00.000Z",
          "queueDate": "2026-11-20",
          "reason": "Routine hypertension checkup",
          "isWalkIn": false
        },
        "tokenNumber": 4,
        "appointmentCode": "APT-7K9M2Q3X"
      }
    }
    ```
  - `400 Bad Request` (`INVALID_REQUEST`): Slot unavailable, past time, or > 30 days.
  - `403 Forbidden` (`EMAIL_NOT_VERIFIED`): Patient email address unverified.
  - `409 Conflict` (`CONFLICT`): Slot concurrently booked or patient has overlapping active appointment.

---

### 47. List Appointments (`GET /appointments`)
- **Description**: Role-scoped listing of appointments with filters (`date`, `from`, `to`, `doctorId`, `patientId`, `status`), sorted by start time ascending. Patients see own, doctors see own, staff and admin see all. Additive projection includes `patient` (`_id`, `name`, `phone`, `patientCode`) and `doctor` (`_id`, `name`, `specialty`, `clinicRoom`). Staff listing includes reception fields only. Admin responses omit reason.
- **Auth**: `Authorization: Bearer <accessToken>`
- **Query Parameters**:
  - `date`: Filter by `YYYY-MM-DD` queueDate
  - `from`: Start timestamp (ISO string or `YYYY-MM-DD`) evaluated in Asia/Kolkata timezone
  - `to`: End timestamp (ISO string or `YYYY-MM-DD`) evaluated in Asia/Kolkata timezone
  - `doctorId`: Doctor ID filter
  - `patientId`: Patient ID filter
  - `status`: Appointment status filter
  - `page`: Page number (default: 1)
  - `limit`: Items per page (default: 20, max: 100)
- **Responses**:
  - `200 OK`:
    ```json
    {
      "success": true,
      "data": {
        "appointments": [
          {
            "_id": "673b22e18d6a36bc6ad50401",
            "appointmentCode": "APT-7K9M2Q3X",
            "tokenNumber": 1,
            "status": "booked",
            "start": "2026-11-23T03:30:00.000Z",
            "end": "2026-11-23T03:45:00.000Z",
            "queueDate": "2026-11-23",
            "isWalkIn": false,
            "patient": {
              "_id": "673b22e18d6a36bc6ad50230",
              "name": "Aarav Sharma",
              "phone": "+919820112233",
              "patientCode": "P-173200-0001"
            },
            "doctor": {
              "_id": "673b22e18d6a36bc6ad50220",
              "name": "Dr. Rajesh Kulkarni",
              "specialty": "Cardiology",
              "clinicRoom": "Room 101"
            }
          }
        ],
        "pagination": {
          "total": 1,
          "page": 1,
          "limit": 20,
          "totalPages": 1
        }
      }
    }
    ```

---

### 48. Appointments Daily Summary (`GET /appointments/summary`)
- **Description**: Returns count per appointment status for the given date (default today in Asia/Kolkata). Scoped to doctor's own appointments when called by a doctor.
- **Auth**: `Authorization: Bearer <accessToken>` (Doctor, Staff, Admin)
- **Query Parameters**:
  - `date`: `YYYY-MM-DD` (optional, defaults to current Kolkata day)
- **Responses**:
  - `200 OK`:
    ```json
    {
      "success": true,
      "data": {
        "date": "2026-11-20",
        "counts": {
          "booked": 10,
          "checked_in": 4,
          "in_consultation": 1,
          "completed": 8,
          "cancelled": 2,
          "no_show": 1,
          "total": 26
        }
      }
    }
    ```

---

### 49. Walk-In Registration (`POST /appointments/walk-in`)
- **Description**: Registers a walk-in patient at clinic reception. Finds existing patient by phone or creates one. Creates an appointment with `isWalkIn: true`, `start: input.start || now`, `status: checked_in`, and the next atomic token number. Supports optional `start` time to assign the patient to a specific available slot today. Walk-ins do not consume bookable calendar slots.
- **Auth**: `Authorization: Bearer <accessToken>` (Staff or Admin)
- **Request Body**:
```json
{
  "doctorId": "673b22e18d6a36bc6ad50220",
  "start": "2026-11-23T11:30:00+05:30",
  "name": "Ramesh Gupta",
  "phone": "+919820334455",
  "gender": "male",
  "reason": "Acute fever and joint pain"
}
```
- **Responses**:
  - `201 Created`: Appointment entity, `tokenNumber`, and `appointmentCode`.

---

### 50. Get Appointment by ID (`GET /appointments/:id`)
- **Description**: Returns full appointment details. Enforces ownership: patient of appointment, doctor of appointment, staff, and admin. Any other requester receives `404 NOT_FOUND`. Privacy rule: `reason` is omitted from admin responses.
- **Auth**: `Authorization: Bearer <accessToken>`
- **Responses**:
  - `200 OK`: Appointment details with `tokenNumber` and `appointmentCode`.
  - `404 Not Found` (`NOT_FOUND`): Nonexistent appointment or unauthorized owner.

---

### 51. Reschedule Appointment (`POST /appointments/:id/reschedule`)
- **Description**: Reschedules an appointment to a new slot. Validates new slot availability. Completed, cancelled, in_consultation, and no_show appointments cannot be rescheduled (400). Patients must reschedule > 2 hours before scheduled start. Issues a new token for the new doctor and day.
- **Auth**: `Authorization: Bearer <accessToken>` (Patient, Staff, Admin)
- **Request Body**:
```json
{
  "start": "2026-11-21T10:00:00+05:30",
  "doctorId": "673b22e18d6a36bc6ad50220"
}
```
- **Responses**:
  - `200 OK`: Rescheduled appointment entity with new token number.
  - `400 Bad Request` (`INVALID_REQUEST`): Within 2-hour window, invalid slot, or terminal status.

---

### 52. Cancel Appointment (`POST /appointments/:id/cancel`)
- **Description**: Cancels an appointment and frees the slot so it can immediately be booked by other patients. Patients must cancel > 2 hours before scheduled start. Staff and admin may cancel until consultation starts.
- **Auth**: `Authorization: Bearer <accessToken>` (Patient, Staff, Admin)
- **Request Body**:
```json
{
  "reason": "Unexpected schedule conflict"
}
```
- **Responses**:
  - `200 OK`: Cancellation confirmation and updated appointment entity.
  - `400 Bad Request` (`INVALID_REQUEST`): Less than 2 hours before start for patients or terminal status.

---

### 53. Check-In Patient (`POST /appointments/:id/check-in`)
- **Description**: Checks in a booked patient at clinic reception. Permitted strictly on the scheduled appointment date (`queueDate === todayKolkata`). Allowed transition: `booked -> checked_in`. Writes activity and audit log.
- **Auth**: `Authorization: Bearer <accessToken>` (Staff or Admin)
- **Responses**:
  - `200 OK`: Updated appointment with status `checked_in`.
  - `400 Bad Request` (`INVALID_REQUEST`): Not scheduled date or illegal state transition.

---

### 53a. Get Appointment by Code (`GET /appointments/by-code/:code`)
- **Description**: Returns appointment summary required for reception check-in. Validates appointment code format (`APT-...`). Omits `reason` for admin users. Only staff and admin can access. Returns 404 for nonexistent or cancelled appointments. Rate-limited to 30 requests/minute per user.
- **Auth**: `Authorization: Bearer <accessToken>` (Staff or Admin)
- **Responses**:
  - `200 OK`: Appointment summary (patient name/phone, doctor, tokenNumber, status, time, source).
  - `400 Bad Request` (`VALIDATION_ERROR`): Invalid appointment code format.
  - `401 Unauthorized` (`UNAUTHORIZED`): Missing or invalid token.
  - `403 Forbidden` (`FORBIDDEN`): Role other than staff or admin.
  - `404 Not Found` (`NOT_FOUND`): Nonexistent or cancelled appointment code.
  - `429 Too Many Requests` (`RATE_LIMIT_EXCEEDED`): Exceeded 30 requests per minute.

---

### 53b. Check In by Code (`POST /appointments/check-in-by-code`)
- **Description**: Checks in a booked patient at clinic reception using their appointment code. Permitted strictly on the scheduled appointment date (`queueDate === todayKolkata`). Allowed transition: `booked -> checked_in`. Writes activity (`APPOINTMENT_CHECKED_IN`) and audit log. Returns 404 for nonexistent or cancelled appointments. Rate-limited to 30 requests/minute per user.
- **Auth**: `Authorization: Bearer <accessToken>` (Staff or Admin)
- **Request Body**:
```json
{
  "code": "APT-8X92KM"
}
```
- **Responses**:
  - `200 OK`: Updated appointment with status `checked_in`.
  - `400 Bad Request` (`VALIDATION_ERROR` / `INVALID_REQUEST`): Not scheduled date or appointment is not in `booked` status.
  - `401 Unauthorized` (`UNAUTHORIZED`): Missing or invalid token.
  - `403 Forbidden` (`FORBIDDEN`): Role other than staff or admin.
  - `404 Not Found` (`NOT_FOUND`): Nonexistent or cancelled appointment code.
  - `429 Too Many Requests` (`RATE_LIMIT_EXCEEDED`): Exceeded 30 requests per minute.

---

### 54. Start Consultation (`POST /appointments/:id/start`)
- **Description**: Starts consultation for a checked-in patient. Permitted for the appointment's doctor or an admin. Enforces single consultation limit: only one active `in_consultation` appointment per doctor at a time (returns 409 if another consultation is in progress).
- **Auth**: `Authorization: Bearer <accessToken>` (Doctor, Admin)
- **Responses**:
  - `200 OK`: Updated appointment with status `in_consultation`.
  - `400 Bad Request` (`INVALID_REQUEST`): Illegal transition (e.g. from `booked` directly).
  - `409 Conflict` (`CONFLICT`): Doctor already has an active consultation in progress.

---

### 55. Complete Consultation (`POST /appointments/:id/complete`)
- **Description**: Completes the active consultation and sets consultation end timestamp to current time. Allowed transition: `in_consultation -> completed`.
- **Auth**: `Authorization: Bearer <accessToken>` (Treating Doctor only)
- **Responses**:
  - `200 OK`: Updated appointment with status `completed`.
  - `400 Bad Request` (`INVALID_REQUEST`): Appointment status is not `in_consultation`.

---

### 56. Mark No-Show (`POST /appointments/:id/no-show`)
- **Description**: Marks appointment as no-show. Permitted strictly after the scheduled slot start time. Allowed transitions: `booked -> no_show`, `checked_in -> no_show`. Writes activity and audit log.
- **Auth**: `Authorization: Bearer <accessToken>` (Doctor, Staff, Admin)
- **Responses**:
  - `200 OK`: Updated appointment with status `no_show`.
  - `400 Bad Request` (`INVALID_REQUEST`): Before start time or illegal state transition.

---

## Queue Module Endpoints (`/api/v1/queue`)

### 57. Today Live OPD Queue (`GET /queue/today`)
- **Description**: Live OPD queue display for today in Asia/Kolkata timezone. Scoped to doctor's own queue when called by a doctor; staff and admin provide `doctorId` query parameter. Appointments are ordered strictly: `in_consultation` first, then `checked_in` ordered by token number ascending, then `booked` ordered by start time ascending, then finished appointments (`completed`, `cancelled`, `no_show`). Returns status counts, `nowServing` token, `next` token, and `estimatedWaitMinutes` for waiting patients (average consultation time today or doctor slot length multiplied by patients ahead).
- **Auth**: `Authorization: Bearer <accessToken>` (Doctor, Staff, Admin)
- **Query Parameters**:
  - `doctorId`: Doctor ID (required for staff/admin, optional for doctors)
- **Responses**:
  - `200 OK`:
    ```json
    {
      "success": true,
      "data": {
        "doctorId": "673b22e18d6a36bc6ad50220",
        "date": "2026-11-20",
        "counts": {
          "waiting": 3,
          "inConsultation": 1,
          "done": 5,
          "noShow": 1,
          "total": 10
        },
        "nowServing": 5,
        "next": 6,
        "averageConsultationMinutes": 18,
        "queue": [
          {
            "_id": "673b22e18d6a36bc6ad50501",
            "tokenNumber": 5,
            "status": "in_consultation",
            "estimatedWaitMinutes": 0,
            "patient": { "name": "Aarav Sharma", "phone": "+919820112233" }
          },
          {
            "_id": "673b22e18d6a36bc6ad50502",
            "tokenNumber": 6,
            "status": "checked_in",
            "estimatedWaitMinutes": 18,
            "patient": { "name": "Meera Iyer", "phone": "+919820445566" }
          }
        ]
      }
    }
    ```
  - `400 Bad Request` (`VALIDATION_ERROR`): Missing `doctorId` for staff/admin requests.
  - `401 Unauthorized` (`UNAUTHORIZED`): Missing or invalid token.
  - `403 Forbidden` (`FORBIDDEN`): Role other than doctor, staff, or admin.

---

## Settings Module Endpoints (`/api/v1/settings`)

### 58. Get Public Clinic Settings (`GET /settings/public`)
- **Description**: Returns public clinic details (name, address, phone, working hours) and whether demo mode is enabled on the server. Does not expose internal scheduling configuration.
- **Auth**: None (Public)
- **Responses**:
  - `200 OK`:
    ```json
    {
      "success": true,
      "data": {
        "settings": {
          "clinicName": "MedConsults Clinic",
          "address": "14 Turner Road, Bandra West, Mumbai 400050",
          "phone": "+91 98201 22334",
          "workingHours": "Monday – Saturday: 08:00 AM – 08:00 PM, Sunday: Closed",
          "demoEnabled": false
        }
      }
    }
    ```

---

### 59. Get Full Clinic Settings (`GET /settings`)
- **Description**: Retrieves full clinic document including cancellation window and booking horizons.
- **Auth**: `Authorization: Bearer <accessToken>` (Admin only)
- **Responses**:
  - `200 OK`: Complete settings document.
  - `401 Unauthorized` (`UNAUTHORIZED`): Missing or invalid token.
  - `403 Forbidden` (`FORBIDDEN`): User is not an admin.

---

### 60. Update Clinic Settings (`PUT /settings`)
- **Description**: Updates clinic configuration and scheduling constraints. Cached for at most 60 seconds; cache is invalidated immediately on update. Records an audit log entry.
- **Auth**: `Authorization: Bearer <accessToken>` (Admin only)
- **Request Body**:
  ```json
  {
    "clinicName": "MedConsults Specialty Clinic",
    "cancellationWindowHours": 2,
    "maxBookingDaysAhead": 30
  }
  ```
- **Responses**:
  - `200 OK`: Updated settings document.
  - `400 Bad Request` (`VALIDATION_ERROR`): Out-of-bounds values (`cancellationWindowHours` must be 0-48, `maxBookingDaysAhead` must be 1-90).
  - `401 Unauthorized` (`UNAUTHORIZED`): Missing or invalid token.
  - `403 Forbidden` (`FORBIDDEN`): User is not an admin.

---

## Notes Module Endpoints (`/api/v1/notes`)

### 61. Create Consultation Note (`POST /notes`)
- **Description**: Creates a clinical, shared, or internal consultation note. Doctors may author notes only for patients they have an appointment with. Staff and admin may create only internal notes.
- **Auth**: `Authorization: Bearer <accessToken>` (Doctor, Staff, Admin)
- **Request Body**:
  ```json
  {
    "patientId": "673b22e18d6a36bc6ad50101",
    "appointmentId": "673b22e18d6a36bc6ad50201",
    "body": "Patient reports mild chest discomfort on exertion. ECG normal.",
    "visibility": "clinical",
    "isDraft": true,
    "amends": "673b22e18d6a36bc6ad50301"
  }
  ```
- **Responses**:
  - `201 Created`: Created note document.
  - `400 Bad Request` (`VALIDATION_ERROR`): Missing patientId or body length > 5000 characters.
  - `403 Forbidden` (`FORBIDDEN`): Doctor has no appointment with patient, or staff/admin attempted clinical/shared note.

---

### 62. List Notes (`GET /notes`)
- **Description**: Role-scoped list of notes. Can list notes for a specific patient (`patientId`) or, for doctors, all notes authored by the logged-in doctor across patients (`author=me`).
  - When `patientId` is provided: clinical notes are visible strictly to the author doctor; shared notes are visible to the author and patient (when finalised); internal notes are visible to treating doctors, staff, and admin.
  - When `author=me` is provided (Doctor only): returns all notes authored by the doctor across patients with support for status, visibility, patient, and date range filters. Any list request that returns clinical or shared notes writes one audit log entry with the sensitive note count (omitting note body text). Other roles requesting `author=me` receive `403 FORBIDDEN`.
- **Auth**: `Authorization: Bearer <accessToken>` (Authenticated)
- **Query Parameters**:
  - `patientId`: Patient ID (required if `author=me` is not used)
  - `author`: `me` (Doctor only; lists doctor's authored notes across all patients)
  - `status`: Filter by note state (`draft` or `finalised`)
  - `visibility`: Filter by note visibility (`clinical`, `shared`, or `internal`)
  - `from`: Start creation timestamp (ISO string or `YYYY-MM-DD`)
  - `to`: End creation timestamp (ISO string or `YYYY-MM-DD`)
  - `page`: Page number (default: 1)
  - `limit`: Items per page (default: 20, max: 100)
- **Responses**:
  - `200 OK`:
    ```json
    {
      "success": true,
      "data": {
        "notes": [
          {
            "_id": "673b22e18d6a36bc6ad50601",
            "patientId": {
              "_id": "673b22e18d6a36bc6ad50101",
              "name": "Aarav Sharma",
              "patientCode": "PAT-2026-0001",
              "dob": "1990-05-14T00:00:00.000Z",
              "gender": "male",
              "phone": "+919820112233"
            },
            "authorId": {
              "_id": "673b22e18d6a36bc6ad50201",
              "name": "Dr. Tapas",
              "role": "doctor"
            },
            "body": "Complaint: Exertional fatigue.\nFindings: Blood pressure 128/82.\nDiagnosis: Stage 1 hypertension.\nPlan: Low sodium diet and 30m aerobic exercise daily.",
            "visibility": "shared",
            "isDraft": false,
            "finalisedAt": "2026-11-23T11:00:00.000Z",
            "createdAt": "2026-11-23T10:45:00.000Z"
          }
        ],
        "pagination": {
          "total": 1,
          "page": 1,
          "limit": 20,
          "totalPages": 1
        }
      }
    }
    ```
  - `400 Bad Request` (`VALIDATION_ERROR`): Neither `patientId` nor `author=me` provided, or invalid parameters.
  - `403 Forbidden` (`FORBIDDEN`): Non-doctor caller attempting to use `author=me`.

---

### 63. Get Own Shared Notes (`GET /notes/mine`)
- **Description**: Patient shortcut to fetch their own shared finalised consultation notes.
- **Auth**: `Authorization: Bearer <accessToken>` (Patient only)
- **Responses**:
  - `200 OK`: Paginated list of shared notes.

---

### 64. Get Note Details (`GET /notes/:id`)
- **Description**: Retrieves single note document if caller satisfies visibility rules. Returns 404 if caller is forbidden from seeing the note.
- **Auth**: `Authorization: Bearer <accessToken>` (Authenticated)
- **Responses**:
  - `200 OK`: Note document.
  - `404 Not Found` (`NOT_FOUND`): Note does not exist or caller not permitted to view it.

---

### 65. Update Draft Note (`PATCH /notes/:id`)
- **Description**: Updates note text. Permitted only for the author doctor/staff while `isDraft` is true. Finalised notes cannot be updated.
- **Auth**: `Authorization: Bearer <accessToken>` (Author only)
- **Request Body**:
  ```json
  {
    "body": "Updated consultation observation and prescription."
  }
  ```
- **Responses**:
  - `200 OK`: Updated note document.
  - `400 Bad Request` (`INVALID_REQUEST`): Note is already finalised.
  - `404 Not Found` (`NOT_FOUND`): Note does not exist or caller is not author.

---

### 66. Finalise Consultation Note (`POST /notes/:id/finalise`)
- **Description**: Locks note permanently (`isDraft: false`, sets `finalisedAt`). Finalised notes cannot be edited or deleted. Writes an activity entry on patient.
- **Auth**: `Authorization: Bearer <accessToken>` (Author only)
- **Responses**:
  - `200 OK`: Finalised note document.
  - `400 Bad Request` (`INVALID_REQUEST`): Note is already finalised.
  - `404 Not Found` (`NOT_FOUND`): Note not found or not author.

---

### 67. Delete Note (`DELETE /notes/:id`)
- **Description**: Soft deletes note. For internal administrative notes (`visibility: internal`), staff, admin, and the author may delete. For clinical and shared consultation notes (`visibility: clinical` or `shared`), strictly permitted only for the author doctor on unfinalised drafts.
- **Auth**: `Authorization: Bearer <accessToken>` (Author, Staff, Admin)
- **Responses**:
  - `200 OK`: Deletion confirmation.
  - `400 Bad Request` (`INVALID_REQUEST`): Finalised clinical note cannot be deleted.

---

## Tasks Module Endpoints (`/api/v1/tasks`)

### 68. Create Task (`POST /tasks`)
- **Description**: Creates a follow-up or administrative task. Doctors may only assign tasks to themselves for their own patients. Staff and admin may assign to any doctor, staff, or admin.
- **Auth**: `Authorization: Bearer <accessToken>` (Doctor, Staff, Admin)
- **Request Body**:
  ```json
  {
    "title": "Call patient to confirm MRI appointment",
    "description": "Ensure patient is informed of fasting instructions.",
    "patientId": "673b22e18d6a36bc6ad50101",
    "assignedTo": "673b22e18d6a36bc6ad50005",
    "dueDate": "2026-11-25T10:00:00.000Z",
    "priority": "high"
  }
  ```
- **Responses**:
  - `201 Created`: Created task document.
  - `400 Bad Request` (`VALIDATION_ERROR`): Neither patientId nor leadId provided, or invalid assignee.
  - `403 Forbidden` (`FORBIDDEN`): Doctor assigning to someone else or non-patient.

---

### 69. List Tasks (`GET /tasks`)
- **Description**: List tasks categorized by tab (`today`, `upcoming`, `overdue`, `completed`) computed around Asia/Kolkata midnight. Filters by `assignedTo` (default: caller), `priority`, `patientId`, `leadId`.
- **Auth**: `Authorization: Bearer <accessToken>` (Doctor, Staff, Admin)
- **Query Parameters**:
  - `tab`: `today` | `upcoming` | `overdue` | `completed`
  - `assignedTo`: User ID
  - `priority`: `high` | `medium` | `low`
  - `page`: Page number (default: 1)
  - `limit`: Items per page (default: 20)
- **Responses**:
  - `200 OK`: Paginated list of tasks.

---

### 70. Get Task Details (`GET /tasks/:id`)
- **Description**: Retrieves single task details.
- **Auth**: `Authorization: Bearer <accessToken>` (Doctor, Staff, Admin)
- **Responses**:
  - `200 OK`: Task document.
  - `404 Not Found` (`NOT_FOUND`): Task not found or forbidden.

---

### 71. Update Task (`PATCH /tasks/:id`)
- **Description**: Updates task attributes. Permitted for assignee, creator, staff, or admin.
- **Auth**: `Authorization: Bearer <accessToken>` (Assignee, Creator, Staff, Admin)
- **Request Body**:
  ```json
  {
    "priority": "medium",
    "description": "Updated follow-up instructions."
  }
  ```
- **Responses**:
  - `200 OK`: Updated task document.

---

### 72. Complete Task (`POST /tasks/:id/complete`)
- **Description**: Marks task status as completed (`completedAt: Date`) and logs activity on patient or lead.
- **Auth**: `Authorization: Bearer <accessToken>` (Assignee, Creator, Staff, Admin)
- **Responses**:
  - `200 OK`: Completed task document.

---

### 73. Reopen Task (`POST /tasks/:id/reopen`)
- **Description**: Reopens a completed task and logs activity on patient or lead.
- **Auth**: `Authorization: Bearer <accessToken>` (Assignee, Creator, Staff, Admin)
- **Responses**:
  - `200 OK`: Reopened task document.

---

### 74. Delete Task (`DELETE /tasks/:id`)
- **Description**: Soft deletes task (`isDeleted: true`).
- **Auth**: `Authorization: Bearer <accessToken>` (Assignee, Creator, Staff, Admin)
- **Responses**:
  - `200 OK`: Deletion confirmation.

---

## Notifications Module Endpoints (`/api/v1/notifications`)

### 75. List Notifications (`GET /notifications`)
- **Description**: Retrieves authenticated user notifications sorted by creation date descending. Returns unreadCount.
- **Auth**: `Authorization: Bearer <accessToken>` (Authenticated)
- **Query Parameters**:
  - `read`: `true` | `false`
  - `type`: Notification type
  - `page`: Page number (default: 1)
  - `limit`: Items per page (default: 20)
- **Responses**:
  - `200 OK`:
    ```json
    {
      "success": true,
      "data": {
        "notifications": [],
        "unreadCount": 3,
        "pagination": { "total": 3, "page": 1, "limit": 20, "totalPages": 1 }
      }
    }
    ```

---

### 76. Mark Notification as Read (`PATCH /notifications/:id/read`)
- **Description**: Marks single notification as read for authenticated user.
- **Auth**: `Authorization: Bearer <accessToken>` (Authenticated)
- **Responses**:
  - `200 OK`: Updated notification document.
  - `404 Not Found` (`NOT_FOUND`): Notification does not belong to caller.

---

### 77. Mark All Notifications as Read (`POST /notifications/read-all`)
- **Description**: Bulk marks all unread notifications for authenticated user as read.
- **Auth**: `Authorization: Bearer <accessToken>` (Authenticated)
- **Responses**:
  - `200 OK`: Update count.

---

### 78. Delete Notification (`DELETE /notifications/:id`)
- **Description**: Permanently deletes single notification belonging to authenticated user.
- **Auth**: `Authorization: Bearer <accessToken>` (Authenticated)
- **Responses**:
  - `200 OK`: Deletion confirmation.

---

## Reports Module Endpoints (`/api/v1/reports`)

### 79. Performance Summary Report (`GET /reports/summary`)
- **Description**: Total leads, conversion rate, total appointments, and no-show rate with comparative delta against previous period of equal length. Date range max 366 days, bucketed in Asia/Kolkata.
- **Auth**: `Authorization: Bearer <accessToken>` (Staff, Admin)
- **Query Parameters**:
  - `from`: Start date `YYYY-MM-DD`
  - `to`: End date `YYYY-MM-DD`
- **Responses**:
  - `200 OK`: Summary metrics and delta comparison.

---

### 80. Leads by Source Report (`GET /reports/leads-by-source`)
- **Description**: Breakdown of leads by acquisition source with percentage shares.
- **Auth**: `Authorization: Bearer <accessToken>` (Staff, Admin)
- **Query Parameters**: `from`, `to`
- **Responses**:
  - `200 OK`: Distribution list with counts and percentages.

---

### 81. Funnel Stages Report (`GET /reports/funnel`)
- **Description**: Count of leads at each pipeline stage (`new`, `contacted`, `consultation_booked`, `consulted`, `follow_up`, `closed`, `lost`).
- **Auth**: `Authorization: Bearer <accessToken>` (Staff, Admin)
- **Query Parameters**: `from`, `to`
- **Responses**:
  - `200 OK`: Stage count list and total.

---

### 82. Leads Over Time Report (`GET /reports/leads-over-time`)
- **Description**: Lead counts bucketed by day or week in Asia/Kolkata timezone.
- **Auth**: `Authorization: Bearer <accessToken>` (Admin only)
- **Query Parameters**:
  - `granularity`: `day` | `week` (default: `day`)
  - `from`, `to`
- **Responses**:
  - `200 OK`: Chronological bucket counts.

---

### 83. Doctor Workload Report (`GET /reports/doctor-workload`)
- **Description**: Workload metrics per doctor: total appointments, completed, cancelled, no-shows, completion rate, and fee generated.
- **Auth**: `Authorization: Bearer <accessToken>` (Admin only)
- **Query Parameters**: `from`, `to`
- **Responses**:
  - `200 OK`: Per-doctor workload array.

---

### 84. No-Shows Report (`GET /reports/no-shows`)
- **Description**: Breakdown of no-shows categorized by doctor and acquisition source.
- **Auth**: `Authorization: Bearer <accessToken>` (Admin only)
- **Query Parameters**: `from`, `to`
- **Responses**:
  - `200 OK`: Breakdown by doctor and source.

---

### 85. Top Staff Report (`GET /reports/top-staff`)
- **Description**: Staff performance metrics: patient registrations, appointments booked, and lead stage movements.
- **Auth**: `Authorization: Bearer <accessToken>` (Admin only)
- **Query Parameters**: `from`, `to`
- **Responses**:
  - `200 OK`: Per-staff operational counts.

---

### 86. Doctor Own Consultation Summary (`GET /reports/my-summary`)
- **Description**: Doctor personal metrics: total appointments, completed, no-shows, and average consultation minutes calculated from actual start and end times.
- **Auth**: `Authorization: Bearer <accessToken>` (Doctor only)
- **Query Parameters**: `from`, `to`
- **Responses**:
  - `200 OK`: Personal metrics.

---

### 87. Export CSV Report (`GET /reports/export.csv`)
- **Description**: Streams CSV report for `leads`, `appointments`, or `patients`. Neutralises CSV formula injection attacks by prepending `'` to cells beginning with `=`, `+`, `-`, `@`, `\t`, or `\r`. Records an audit log entry for every export.
- **Auth**: `Authorization: Bearer <accessToken>` (Admin only)
- **Query Parameters**:
  - `type`: `leads` | `appointments` | `patients` (required)
  - `from`, `to`
- **Responses**:
  - `200 OK`: `text/csv` attachment stream.

---

## Doctor Module Extended Endpoints (`/api/v1/doctors`)

### 88. Doctor Assigned Patients List (`GET /doctors/me/patients`)
- **Description**: Returns patients who have appointments with the authenticated doctor. Includes visitCount, lastVisitDate, nextAppointmentDate, text search (`q` on name, phone, code), and pagination. Excludes clinical notes.
- **Auth**: `Authorization: Bearer <accessToken>` (Doctor only)
- **Query Parameters**:
  - `q`: Search string (optional)
  - `page`: Page number (default: 1)
  - `limit`: Items per page (default: 20)
- **Responses**:
  - `200 OK`:
    ```json
    {
      "success": true,
      "data": {
        "patients": [
          {
            "_id": "673b22e18d6a36bc6ad50101",
            "name": "Rohan Mehra",
            "phone": "+919820011991",
            "email": "rohan.mehra@example.com",
            "gender": "male",
            "patientCode": "PAT-ROHAN-01",
            "visitCount": 2,
            "lastVisitDate": "2026-11-17T04:30:00.000Z",
            "nextAppointmentDate": "2026-11-25T04:30:00.000Z"
          }
        ],
        "pagination": { "total": 1, "page": 1, "limit": 20, "totalPages": 1 }
      }
    }
    ```

---

## Real-Time Events (Socket.io)

### Connection & Authentication
- **Transport**: Socket.io attached to the HTTP server (same origin/port as `/api/v1`), with CORS restricted to `CORS_ORIGINS`.
- **Handshake Auth**: Client passes the in-memory JWT access token via `socket.handshake.auth.token` (or `Authorization: Bearer <token>` header).
- **Rejection Errors**:
  - `UNAUTHORIZED`: Missing token or deleted user
  - `TOKEN_INVALID`: Malformed or invalid signature
  - `TOKEN_EXPIRED`: Expired access token
  - `FORBIDDEN`: Blocked user (`status: "blocked"`)
  - `RATE_LIMIT_EXCEEDED`: Per-IP connection limit exceeded
- **Session Lifecycle**: Connected sockets are automatically disconnected when the access token expires, on `POST /auth/logout`, or when a user/doctor is blocked.

### Rooms
| Room | Members |
| --- | --- |
| `user:{id}` | Every authenticated user (by `user._id`) |
| `doctor:{doctorId}` | Authenticated doctor (by `doctor._id`) |
| `clinic` | Authenticated `staff` and `admin` users |

### Emitted Events (Post-Commit, Non-PII)
All events are emitted strictly after the database write succeeds and wrapped so socket failures never break API actions. Payloads contain no names, phone numbers, reasons, or clinical notes:

| Event | Rooms | Payload |
| --- | --- | --- |
| `appointment.changed` | `clinic`, `doctor:{doctorId}`, `user:{patientUserId}` | `{ "appointmentId": string, "doctorId": string, "status": string, "tokenNumber": number, "queueDate": string }` |
| `queue.changed` | `clinic`, `doctor:{doctorId}` | `{ "doctorId": string, "queueDate": string }` |
| `notification.created` | `user:{id}` | `{ "id": string }` |
| `doctor.presence` | `clinic` | `{ "doctorId": string, "online": boolean }` |

---

## Public Config & Demo Login Endpoints

### `GET /api/v1/health`
- **Description**: Lightweight liveness endpoint for hosted health checks (returns `{ status: "ok", timestamp }` with no secrets or database details).
- **Auth**: Public

### `GET /api/v1/config/public`
- **Description**: Returns `{ demoMode: boolean }` indicating whether `DEMO_MODE` is enabled on the server.
- **Auth**: Public

### `POST /api/v1/auth/demo-login`
- **Description**: Signs in as a pre-seeded fictional demo account for `{ role: "patient" | "doctor" | "staff" | "admin" }`. Returns `404` when `DEMO_MODE` is disabled. Rate-limited per IP. Never accepts an email or user ID from the client. Demo users (`isDemo: true`) cannot change password/email, export data, receive real emails/reminders, or (as demo admin) block/demote/delete users or modify clinic settings.
- **Auth**: Public (gated by `DEMO_MODE=true`)

---

## First-Time Admin Setup Endpoints

### `GET /api/v1/setup/status`
- **Description**: Returns `{ needsSetup: boolean }`, `true` only when zero non-deleted admin users exist AND `SETUP_TOKEN` (32+ chars) is configured.
- **Auth**: Public

### `POST /api/v1/setup/admin`
- **Description**: Creates the first verified, active admin account (`{ setupToken, name, email, password }`). Uses constant-time token comparison, atomic single-document claim (race-safe), strict IP rate limiting (5 req/15 min), and writes `SETUP_ADMIN_CREATED` to the audit log without secrets. Permanently returns `404` once any admin exists.
- **Auth**: Public (one-time setup token)


