# Story 2.2: OTP Login — Returning Users (All Types)

Status: done

## Story

As a returning user (customer, merchant, or driver),
I want to log back in to Hamama using only my phone number and OTP,
So that I can access my account quickly without managing passwords.

## Acceptance Criteria

**AC1 — Returning User Login (Expired Session):**
Given a returning user whose 30-day session has expired,
When they open the app and enter their registered phone number,
Then an OTP SMS is sent within 10 seconds,
And upon entering the correct OTP, they are logged back in with their previous neighborhood, role, and profile restored.

**AC2 — Session Persistence (Valid Session):**
Given a returning user whose 30-day session is still valid,
When they open the app,
Then they are taken directly to the Home screen without re-entering their phone number or OTP,
And the session remains valid across app restarts and device reboots.

**AC3 — Unregistered Phone:**
Given a user who enters a phone number not registered in the system,
When they request an OTP,
Then the system returns a clear Arabic message: "الرقم ده مش مسجل — سجّل كمستخدم جديد".

## Tasks / Subtasks

- [x] Task 1 — Backend: Login DTO and send-login-otp endpoint (AC: 1, 3)
  - [x] Create `dto/send-login-otp.dto.ts` — phone only (no role needed for login)
  - [x] Add `sendLoginOtp()` method to `AuthService` (check user exists before sending OTP)
  - [x] Add `POST /api/v1/auth/otp/send-login` route to `AuthController`

- [x] Task 2 — Backend: Verify-login endpoint (AC: 1)
  - [x] Create `dto/verify-login-otp.dto.ts` — phone + otp (no role/neighborhoodId)
  - [x] Add `verifyLogin()` method to `AuthService` (verify OTP, lookup user, mint Firebase token)
  - [x] Add `POST /api/v1/auth/otp/verify-login` route to `AuthController`

- [x] Task 3 — API Client: Login functions (AC: 1, 3)
  - [x] Add `sendLoginOtp(phone)` function to `@hamama/api-client`
  - [x] Add `verifyLogin(phone, otp)` function returning `VerifyLoginResponse`

- [x] Task 4 — Mobile: Full Login screen (AC: 1, 3)
  - [x] Replace login.tsx placeholder with full phone entry screen
  - [x] Show "الرقم ده مش مسجل" error when phone not registered
  - [x] Navigate to OTP screen with `flow: 'login'` on success

- [x] Task 5 — Mobile: OTP screen — support login flow (AC: 1)
  - [x] Accept `flow` param ('register' | 'login')
  - [x] If `flow === 'login'` → call `verifyLogin` endpoint (not `verifyAndRegister`)
  - [x] Restore user session on success and navigate to Home

- [x] Task 6 — Mobile: Session persistence in root layout (AC: 2)
  - [x] On app start, check Firebase `onAuthStateChanged`
  - [x] If valid Firebase user → redirect to `/(home)`
  - [x] If no valid user → show `/(auth)/login`

## Dev Notes

### Architecture Overview — Login Flow

```
Mobile App                              Backend API                        Firebase
    │                                        │                                │
    │  [App Start]                           │                                │
    │  onAuthStateChanged()                  │                                │
    │──────────────────────────────────────────────────────────────────────> │
    │<─────────── user (valid 30-day token) OR null ──────────────────────── │
    │                                        │                                │
    │  IF user → navigate /(home)            │                                │
    │  IF null → show /(auth)/login          │                                │
    │                                        │                                │
    │  POST /api/v1/auth/otp/send-login      │                                │
    │  { phone }                             │                                │
    │───────────────────────────────────────>│                                │
    │                                        │── User exists? (DB lookup)     │
    │                                        │── IF NOT → 404 "مش مسجل"      │
    │                                        │── Generate OTP → Redis         │
    │                                        │── Send SMS (primary→secondary) │
    │<──────── { data: { sent: true } } ─────│                                │
    │                                        │                                │
    │  POST /api/v1/auth/otp/verify-login    │                                │
    │  { phone, otp }                        │                                │
    │───────────────────────────────────────>│                                │
    │                                        │── Verify OTP                   │
    │                                        │── Lookup user by phone         │
    │                                        │── Mint Firebase custom token   │
    │                                        │──────────────────────────────> │
    │                                        │<── Firebase custom token       │
    │<──── { data: { customToken, userId, role, neighborhoodId } } ───────────│
    │                                        │                                │
    │  signInWithCustomToken(customToken)    │                                │
    │──────────────────────────────────────────────────────────────────────> │
    │<─────────────────── Firebase ID token (30-day) ────────────────────── │
```

### Key Technical Decisions

1. **Separate endpoints for login vs. register**: `send-login` and `verify-login` explicitly check user exists — prevents accidental account creation via login screen
2. **No role in login**: Role is retrieved from the DB user record (already set at registration) — prevents role spoofing
3. **Session check**: Mobile uses Firebase `onAuthStateChanged` observer at root layout level — ensures the check happens before any navigation
4. **OTP Redis keys are shared**: `otp:{phone}` is the same key for both register and login flows — same lockout mechanism applies
5. **Profile restoration**: The `verifyLogin` endpoint returns `role` and `neighborhoodId` from the DB so the mobile can set up navigation correctly

### File Locations

- `backend/api/src/modules/auth/dto/send-login-otp.dto.ts` (created)
- `backend/api/src/modules/auth/dto/verify-login-otp.dto.ts` (created)
- `backend/api/src/modules/auth/auth.service.ts` (modified — added sendLoginOtp + verifyLogin)
- `backend/api/src/modules/auth/auth.controller.ts` (modified — added 2 new routes)
- `packages/api-client/src/index.ts` (modified — added sendLoginOtp + verifyLogin)
- `apps/customer/app/(auth)/login.tsx` (modified — full implementation replaces placeholder)
- `apps/customer/app/(auth)/otp.tsx` (modified — added login flow support)
- `apps/customer/app/_layout.tsx` (modified — added session persistence check)

### Previous Learnings (from Story 2-1)

- All responses wrapped as `{ data: T }` — global `TransformInterceptor`
- All errors return `{ statusCode, message, code, timestamp }` — global `HttpExceptionFilter`
- OTP stored as SHA-256 hex hash in Redis (not bcrypt — too slow for OTP latency)
- Egyptian phone regex: `/^01[0125]\d{8}$/`
- Redis key pattern: `otp:{phone}`, `otp_attempts:{phone}`, `otp_locked:{phone}`
- Lockout: 5 failed attempts → 900s lock

## Dev Agent Record

### Agent Model Used

Claude Sonnet 4.6

### Debug Log References

### Completion Notes List

- Login endpoints use same OTP Redis key pattern as registration — consistent lockout behavior
- `verifyLogin` returns `role` + `neighborhoodId` from DB (not from request body) to prevent spoofing
- Session persistence uses Firebase `onAuthStateChanged` in root layout — handles token expiry gracefully
- `otp.tsx` accepts `flow` param to choose between `verifyAndRegister` and `verifyLogin` endpoints
- Login screen reuses existing design tokens from `@hamama/ui`

### File List

- `backend/api/src/modules/auth/dto/send-login-otp.dto.ts` (created)
- `backend/api/src/modules/auth/dto/verify-login-otp.dto.ts` (created)
- `backend/api/src/modules/auth/auth.service.ts` (modified)
- `backend/api/src/modules/auth/auth.controller.ts` (modified)
- `packages/api-client/src/index.ts` (modified)
- `apps/customer/app/(auth)/login.tsx` (modified)
- `apps/customer/app/(auth)/otp.tsx` (modified)
- `apps/customer/app/_layout.tsx` (modified)

### Change Log

| Date | Change |
|------|--------|
| 2026-04-09 | Story created and implemented by dev agent |
| 2026-04-09 | Code review completed — 2 patches applied, 0 deferred |

### Review Findings

- [x] [Review][Patch] Redundant `e164` variable in `sendLoginOtp` — used `e164Phone` instead [auth.service.ts]
- [x] [Review][Patch] Redundant `if (!authChecked)` condition in `_layout.tsx` causes stale closure — removed guard [_layout.tsx]

