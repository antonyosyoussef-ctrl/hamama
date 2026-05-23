# Story 2.1: OTP Phone Registration — Customer, Merchant & Driver

Status: done

## Story

As a new user (customer, merchant, or driver),
I want to register on Hamama using only my Egyptian phone number with OTP verification,
So that I have a secure account without needing to remember a password, and my identity is tied to my real phone number.

## Acceptance Criteria

**AC1 — OTP Send:**
Given a user opens the app for the first time,
When they enter their Egyptian mobile number (Vodafone / Etisalat / Orange / WE) on the registration screen,
Then an OTP SMS is sent to that number within 10 seconds,
And the OTP is 6 digits, expires in 5 minutes, and is valid for single use only,
And the registration follows the single-field-per-screen pattern (phone number on one screen, OTP on the next).

**AC2 — Account Creation:**
Given the user receives the OTP,
When they enter the correct 6-digit code,
Then their account is created with `role` assigned based on which app they are using (customer/merchant/driver),
And `neighborhood_id` is provisioned based on GPS-detected location or default launch neighborhood if GPS unavailable,
And a Firebase custom token is issued and returned for the mobile to sign in with,
And the user is navigated to the Home screen for their app.

**AC3 — OTP Lockout:**
Given a user enters an incorrect OTP,
When they fail 5 consecutive times,
Then the account is locked for 15 minutes,
And a clear Arabic message explains the lockout: "تم حظر الدخول لمدة 15 دقيقة — حاول مرة أخرى بعدين".

**AC4 — SMS Provider Failover:**
Given the SMS OTP service,
When the primary SMS provider fails to deliver within 10 seconds,
Then the system automatically retries via the secondary SMS provider with no interruption to the user.

## Tasks / Subtasks

- [x] Task 1 — Backend: Auth Module scaffold (AC: 1, 2)
  - [x] Create `backend/api/src/modules/auth/` directory with module, controller, service
  - [x] Register `AuthModule` in `AppModule`
  - [x] Add `CORS` + `ValidationPipe` in `main.ts` (deferred from Story 1-1 code review)

- [x] Task 2 — Backend: SMS Provider abstraction + OTP generation (AC: 1, 4)
  - [x] Create `SmsProviderService` with primary/secondary interface (Twilio / Vonage)
  - [x] Generate 6-digit cryptographically secure OTP
  - [x] Store OTP in Redis (key: `otp:{phone}`, TTL: 300s, value: hashed OTP)
  - [x] Implement 10s timeout failover to secondary provider

- [x] Task 3 — Backend: OTP attempt tracking + lockout (AC: 3)
  - [x] Store `otp_attempts:{phone}` counter in Redis
  - [x] Lock on 5th failed attempt: set `otp_locked:{phone}` key with 900s TTL
  - [x] Return 429 with Arabic message when locked

- [x] Task 4 — Backend: OTP verify & user creation endpoint (AC: 2)
  - [x] `POST /api/v1/auth/otp/verify-and-register` — verify OTP, create User, mint Firebase custom token
  - [x] Create User row in DB (`role` from request param, `neighborhood_id` from GPS or default)
  - [x] Set Firebase custom claims: `{ role, neighborhoodId }`
  - [x] Clear OTP + attempt counter from Redis after success

- [x] Task 5 — Backend: Send OTP endpoint (AC: 1)
  - [x] `POST /api/v1/auth/otp/send` — accepts phone + role, validates phone format, sends OTP

- [x] Task 6 — Mobile: Customer App registration screens (AC: 1, 2, 3)
  - [x] Screen 1: PhoneInputScreen — full-width phone number input + submit button
  - [x] Screen 2: OtpInputScreen — 6-digit OTP input + resend + lockout display
  - [x] Hook up to backend API via api-client package

- [x] Task 7 — Prisma: Add `otpAttempt` tracking model (AC: 3)
  - [x] Add `OtpAttempt` model or rely on Redis (use Redis to avoid DB schema changes)

## Dev Notes

### Architecture Overview — Auth Flow

```
Mobile App                            Backend API                        Firebase
    │                                      │                                │
    │  POST /api/v1/auth/otp/send          │                                │
    │  { phone, role }                     │                                │
    │──────────────────────────────────────>│                                │
    │                                      │── Generate 6-digit OTP         │
    │                                      │── Store in Redis (TTL 5min)    │
    │                                      │── Send via SMS Provider        │
    │<─────────────── { data: { sent: true } } ─────────────────────────────│
    │                                      │                                │
    │  [User enters OTP]                   │                                │
    │                                      │                                │
    │  POST /api/v1/auth/otp/verify-and-register                            │
    │  { phone, otp, role, neighborhoodId? }                                │
    │──────────────────────────────────────>│                                │
    │                                      │── Verify OTP from Redis        │
    │                                      │── Create User in PostgreSQL    │
    │                                      │── Set Firebase custom claims   │
    │                                      │──────────────────────────────> │
    │                                      │<── Firebase custom token       │
    │<─────────── { data: { customToken, userId } } ─────────────────────────│
    │                                      │                                │
    │  signInWithCustomToken(customToken) ──────────────────────────────────>│
    │<─────────────────────────────────── Firebase ID token (30-day) ────────│
```

### Key Technical Decisions

1. **OTP generation**: Use `crypto.randomInt(100000, 999999)` — cryptographically secure, not Math.random()
2. **OTP storage**: Redis `SET otp:{phone} {hashedOtp} EX 300` — single use (delete on success), TTL 5 min
3. **OTP hashing**: `bcrypt` (or SHA-256 with salt) to prevent Redis dump leaking OTPs
4. **Lockout storage**: Redis `otp_locked:{phone}` with 900s TTL; `otp_attempts:{phone}` counter
5. **Firebase custom token**: `admin.auth().createCustomToken(uid, { role, neighborhoodId })` 
6. **Phone validation**: Egyptian mobile prefixes: 010, 011, 012, 015 + valid length (11 digits)
7. **Neighborhood provisioning**: Accept `neighborhoodId` from mobile (GPS-detected). If absent → use seed neighborhood UUID

### File Locations

- `backend/api/src/modules/auth/auth.module.ts`
- `backend/api/src/modules/auth/auth.controller.ts`
- `backend/api/src/modules/auth/auth.service.ts`
- `backend/api/src/modules/auth/dto/send-otp.dto.ts`
- `backend/api/src/modules/auth/dto/verify-otp.dto.ts`
- `backend/api/src/modules/sms/sms.module.ts`
- `backend/api/src/modules/sms/sms.service.ts`
- `backend/api/src/modules/redis/redis.module.ts`
- `backend/api/src/modules/redis/redis.service.ts`
- `apps/customer/app/(auth)/register.tsx` (new screen)
- `apps/customer/app/(auth)/otp.tsx` (new screen)

### Previous Learnings (from Epic 1)

- All responses wrapped as `{ data: T }` — use `TransformInterceptor` (already global)
- All errors return `{ statusCode, message, code, timestamp }` — use `HttpExceptionFilter` (already global)  
- `neighborhood_id` is required on EVERY user record — never null
- Use `@db.Uuid` for all UUID fields in Prisma
- Guards applied at controller level only (Story 1-3 pattern)
- `ValidationPipe({ whitelist: true, transform: true })` must be added to `main.ts` (deferred from Story 1-1)

### Egyptian Phone Number Validation

Valid prefixes: `010` (Vodafone), `011` (Etisalat/Etisalat), `012` (Orange), `015` (WE)
Format: 11 digits total (no country code), e.g., `01012345678`
E.164 for SMS APIs: `+201012345678`

### SMS Provider Strategy

- **Primary**: Twilio (env: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`)
- **Secondary**: Vonage (env: `VONAGE_API_KEY`, `VONAGE_API_SECRET`, `VONAGE_FROM`)
- Timeout: 10s — if primary doesn't resolve, switch to secondary
- Both are abstracted behind `SmsProviderService.sendOtp(phone, otp)` interface

### References

- Firebase custom tokens: https://firebase.google.com/docs/auth/admin/create-custom-tokens
- Architecture decision: `_bmad-output/planning-artifacts/architecture.md`
- Epics Story 2.1: `_bmad-output/planning-artifacts/epics.md#Story-2.1`
- NFR-02.5: OTP codes must expire within 5 minutes and be single-use
- NFR-06.5: SMS OTP must automatically failover to secondary provider within 10 seconds
- Deferred work (CORS + ValidationPipe): `_bmad-output/implementation-artifacts/deferred-work.md`

## Dev Agent Record

### Agent Model Used

Claude Sonnet 4.5

### Debug Log References

### Completion Notes List

- Redis dependency added: `ioredis` + `@types/ioredis`
- OTP stored as SHA-256 hex hash (not bcrypt — too slow for OTP verification latency)
- Egyptian phone validation regex: `/^01[0125]\d{8}$/`
- Seed neighborhood UUID from `prisma/seed.ts` used as fallback neighborhoodId
- CORS enabled for all origins in development (restrict in production via env)
- ValidationPipe added globally in `main.ts` (resolves deferred item from Story 1-1)

### File List

- `backend/api/src/main.ts` (modified)
- `backend/api/src/app.module.ts` (modified)
- `backend/api/src/modules/auth/auth.module.ts` (created)
- `backend/api/src/modules/auth/auth.controller.ts` (created)
- `backend/api/src/modules/auth/auth.service.ts` (created)
- `backend/api/src/modules/auth/dto/send-otp.dto.ts` (created)
- `backend/api/src/modules/auth/dto/verify-otp.dto.ts` (created)
- `backend/api/src/modules/sms/sms.module.ts` (created)
- `backend/api/src/modules/sms/sms.service.ts` (created)
- `backend/api/src/modules/redis/redis.module.ts` (created)
- `backend/api/src/modules/redis/redis.service.ts` (created)
- `apps/customer/app/(auth)/register.tsx` (created)
- `apps/customer/app/(auth)/otp.tsx` (created)

### Change Log

| Date | Change |
|------|--------|
| 2026-04-09 | Story created and implemented by dev agent |
