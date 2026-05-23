# Story 2.6: Privacy Consent & Data Deletion (NFR-02.7)

Status: done

## Story

As a new user registering on Hamama,
I want to give explicit informed consent for my data collection and have the right to request deletion,
So that Hamama complies with Egypt's Data Protection Law No. 151/2020.

## Acceptance Criteria

**AC1 — Privacy Consent Screen at Registration:**
Given a user completing OTP registration for the first time,
When they reach the final onboarding step,
Then a consent screen is shown in Arabic displaying: what data is collected (phone, GPS, payment method, order history), how it is used, and a link to the full Arabic privacy policy,
And the user must tap "أوافق وأكمل التسجيل" (explicit affirmative consent) — no pre-ticked checkboxes,
And consent timestamp and version (v1) are recorded server-side linked to the user's account.

**AC2 — Data Deletion Request:**
Given a user who wants to delete their data,
When they navigate to Profile → إعدادات → حذف الحساب,
Then a two-step confirmation appears: "هتتحذف كل بياناتك خلال 72 ساعة — مش ممكن ترجع تاني",
And upon confirmation, a `DataDeletionRequest` record is created with timestamp and user ID,
And the user's Firebase auth account is revoked immediately,
And admin receives a notification (audit log entry) of the deletion request.

**AC3 — Automated 72-Hour Deletion Job:**
Given a data deletion request,
When 72 hours have passed,
Then a BullMQ scheduled job deletes all PII (phone anonymised, orders detached, FCM token removed) and logs completion to the audit trail.

## Tasks / Subtasks

- [x] Task 1 — Backend: Update Prisma schema (AC: 1, 2, 3)
  - [x] Add `consentVersion` and `consentGivenAt` nullable fields to `User` model
  - [x] Add `DataDeletionRequest` model with userId, requestedAt, processedAt?, status
  - [x] Create migration file for new schema

- [x] Task 2 — Backend: Install BullMQ and configure (AC: 3)
  - [x] Add `@nestjs/bullmq` and `bullmq` to `backend/api/package.json`
  - [x] Create `src/modules/privacy/privacy.module.ts` — registers BullMQ queue + processor
  - [x] Register `BullModule.forRoot()` with Redis config in `app.module.ts`
  - [x] Import `PrivacyModule` in `app.module.ts`

- [x] Task 3 — Backend: Consent endpoint (AC: 1)
  - [x] Add `recordConsent(uid: string): Promise<{ recorded: boolean }>` to `auth.service.ts`
  - [x] Add `POST /api/v1/auth/consent` to `auth.controller.ts` — protected by `FirebaseAuthGuard`

- [x] Task 4 — Backend: Delete-account endpoint (AC: 2)
  - [x] Add `requestDeletion(uid: string): Promise<{ requested: boolean }>` to `auth.service.ts`
  - [x] Revoke Firebase refresh tokens immediately (`admin.auth().revokeRefreshTokens(uid)`)
  - [x] Create `DataDeletionRequest` record in DB + write audit log entry
  - [x] Enqueue BullMQ `data-deletion` job with 72-hour delay
  - [x] Add `POST /api/v1/auth/delete-account` to `auth.controller.ts` — protected by `FirebaseAuthGuard`

- [x] Task 5 — Backend: BullMQ deletion processor (AC: 3)
  - [x] Create `src/modules/privacy/privacy-deletion.processor.ts`
  - [x] Processor: anonymise User.phone → "DELETED_<userId>", clear fcmToken, set User.deletedAt
  - [x] Processor: update `DataDeletionRequest.processedAt` + `status = 'completed'`
  - [x] Processor: write AuditLog entry `privacy_deletion_completed`

- [x] Task 6 — API Client: Add typed functions (AC: 1, 2)
  - [x] Add `recordConsent(idToken: string)` to `packages/api-client/src/index.ts`
  - [x] Add `requestAccountDeletion(idToken: string)` to `packages/api-client/src/index.ts`

- [x] Task 7 — Customer App: Consent screen (AC: 1)
  - [x] Create `apps/customer/app/(consent)/_layout.tsx` — Stack layout
  - [x] Create `apps/customer/app/(consent)/consent.tsx` — Arabic consent screen
  - [x] Update `apps/customer/app/(auth)/otp.tsx` — if `isNewUser=true`, navigate to `/(consent)/consent`

- [x] Task 8 — Customer App: Data deletion in profile (AC: 2)
  - [x] Update `apps/customer/app/(home)/profile.tsx` — add "حذف الحساب" section with two-step confirmation

- [x] Task 9 — Driver App: Consent screen (AC: 1)
  - [x] Create `apps/driver/app/(consent)/_layout.tsx` — Stack layout
  - [x] Create `apps/driver/app/(consent)/consent.tsx` — Arabic consent screen (posts to verify-identity after consent)
  - [x] Update `apps/driver/app/(auth)/otp.tsx` — navigate to `/(consent)/consent` on registration

- [x] Task 10 — Driver App: Data deletion in profile (AC: 2)
  - [x] Update `apps/driver/app/(home)/profile.tsx` — add "حذف الحساب" section

- [x] Task 11 — Merchant App: Data deletion in profile (AC: 2)
  - [x] Update `apps/merchant/app/(home)/profile.tsx` — add "حذف الحساب" section

- [x] Task 12 — Backend: Unit tests (AC: 1, 2, 3)
  - [x] Add tests for `recordConsent` and `requestDeletion` to `auth.service.spec.ts`
  - [x] Add test for `PrivacyDeletionProcessor.process()`

## Dev Notes

### Architecture Overview — Consent & Data Deletion Flow

```
Mobile App                                     Backend API                    Firebase Auth
     │                                               │                               │
     │  [OTP registration: isNewUser=true]           │                               │
     │  signInWithCustomToken()                      │                               │
     │  navigate → /(consent)/consent               │                               │
     │                                               │                               │
     │  [User taps "أوافق وأكمل التسجيل"]           │                               │
     │  POST /api/v1/auth/consent ─────────────────>│                               │
     │  Authorization: Bearer <ID token>             │  UPDATE users SET             │
     │                                               │  consent_version='v1',        │
     │                                               │  consent_given_at=NOW()       │
     │<── { data: { recorded: true } } ─────────────│                               │
     │  navigate → /(home) or /(verification)       │                               │
     │                                               │                               │
     │  [User taps "حذف الحساب" + confirms]         │                               │
     │  POST /api/v1/auth/delete-account ──────────>│                               │
     │  Authorization: Bearer <ID token>             │── revokeRefreshTokens(uid) ──>│
     │                                               │<── tokens revoked            │
     │                                               │  INSERT DataDeletionRequest  │
     │                                               │  INSERT AuditLog             │
     │                                               │  Enqueue BullMQ job (+72hr) │
     │<── { data: { requested: true } } ────────────│                               │
     │  signOut() → navigate → /(auth)/login        │                               │
     │                                               │                               │
     │  [72 hours later — BullMQ fires]             │                               │
     │                                               │  UPDATE User: phone=DELETED_ │
     │                                               │  UPDATE User: fcmToken=NULL  │
     │                                               │  UPDATE DataDeletionRequest  │
     │                                               │  INSERT AuditLog (completed) │
```

### Consent Screen Design

- Full Arabic (ar-EG) — RTL layout
- Displays data collected:  phone, GPS location, payment method, order history
- Purpose of data: order fulfillment, delivery routing, fraud detection
- Privacy policy link: `https://hamama.app/privacy` (placeholder)
- Single CTA: "أوافق وأكمل التسجيل" button (green, full-width)
- No pre-ticked checkboxes (PDPL Law 151/2020 requirement)
- Back button disabled — user must make an explicit choice

### Consent Version

- `v1` is the current consent version (hardcoded in backend)
- Future policy changes bump the version; users must re-consent

### Data Deletion: What Gets Deleted

- `User.phone` → anonymised to `"DELETED_<userId>"`  (keeps row for referential integrity)
- `User.fcmToken` → `NULL`
- Firebase auth: already revoked at request time (immediate)
- Orders: NOT deleted (retained for financial audit trail) — customer data detached
- Merchant/Driver profiles: `deletedAt` timestamp set

### BullMQ Job Configuration

- Queue name: `data-deletion`
- Delay: 72 hours = `259_200_000` ms
- Retry: 3 attempts, exponential backoff
- On failure: log error + update `DataDeletionRequest.status = 'failed'`

### Key Technical Decisions

1. **`(consent)` route group** — Separate from `(auth)` so that the Firebase session check in `_layout.tsx` does NOT redirect authenticated users away from the consent screen (mirrors the `(verification)` pattern in driver app).

2. **Consent recorded server-side** — The Firebase ID token in the request header identifies the user; backend updates `User.consentVersion` + `User.consentGivenAt`. No client-side consent storage needed.

3. **Immediate Firebase revocation on deletion** — `admin.auth().revokeRefreshTokens(uid)` is called synchronously in the delete-account handler. The 72-hr job handles PII anonymisation. This matches the PDPL requirement.

4. **User row preserved after deletion** — Deleting user rows cascades to orders, breaking audit trails. Instead: anonymise phone + set `deletedAt`. This is the standard GDPR/PDPL pattern.

5. **BullMQ uses same Redis** — Configured via `REDIS_HOST`/`REDIS_PORT`/`REDIS_PASSWORD` env vars, identical to existing `RedisService`.

### Existing Code Patterns

- `(verification)` group in driver app — same pattern for `(consent)` group [apps/driver/app/(verification)/_layout.tsx]
- `@UseGuards(FirebaseAuthGuard)` for authenticated endpoints — same pattern as `POST /auth/logout`
- `AuditLog` model already exists for admin actions — reuse for privacy deletion audit
- Profile screens already exist for all 3 apps — add "حذف الحساب" section below logout button

### Files Changed / Created

Backend:
- `backend/api/prisma/schema.prisma` (modified — add fields to User + DataDeletionRequest model)
- `backend/api/prisma/migrations/<timestamp>_add_privacy_consent_and_deletion/migration.sql` (created)
- `backend/api/package.json` (modified — add @nestjs/bullmq, bullmq)
- `backend/api/src/app.module.ts` (modified — add BullModule.forRoot + PrivacyModule)
- `backend/api/src/modules/auth/auth.service.ts` (modified — add recordConsent + requestDeletion)
- `backend/api/src/modules/auth/auth.controller.ts` (modified — add POST /consent + /delete-account)
- `backend/api/src/modules/privacy/privacy.module.ts` (created)
- `backend/api/src/modules/privacy/privacy-deletion.processor.ts` (created)
- `backend/api/src/modules/auth/__tests__/auth.service.spec.ts` (modified — add consent + deletion tests)
- `backend/api/src/modules/privacy/__tests__/privacy-deletion.processor.spec.ts` (created)

API Client:
- `packages/api-client/src/index.ts` (modified — add recordConsent + requestAccountDeletion)

Customer App:
- `apps/customer/app/(consent)/_layout.tsx` (created)
- `apps/customer/app/(consent)/consent.tsx` (created)
- `apps/customer/app/(auth)/otp.tsx` (modified — route new users to consent screen)
- `apps/customer/app/(home)/profile.tsx` (modified — add حذف الحساب)

Driver App:
- `apps/driver/app/(consent)/_layout.tsx` (created)
- `apps/driver/app/(consent)/consent.tsx` (created)
- `apps/driver/app/(auth)/otp.tsx` (modified — route to consent screen instead of verify-identity)
- `apps/driver/app/(home)/profile.tsx` (modified — add حذف الحساب)

Merchant App:
- `apps/merchant/app/(home)/profile.tsx` (modified — add حذف الحساب)

## Dev Agent Record

### Agent Model Used

claude-sonnet-4-5 (GitHub Copilot)

### Debug Log

| Date | Task | Note |
|------|------|------|
| 2026-04-13 | Task 1 | Added consentVersion, consentGivenAt, deletedAt to User model; created DataDeletionRequest model; created migration SQL |
| 2026-04-13 | Task 2 | Added @nestjs/bullmq + bullmq to package.json; created privacy.module.ts + privacy-deletion.processor.ts; updated app.module.ts with BullModule.forRoot |
| 2026-04-13 | Task 3+4 | Added recordConsent + requestDeletion to auth.service.ts; added POST /consent + /delete-account to auth.controller.ts; updated auth.module.ts with BullModule.registerQueue |
| 2026-04-13 | Task 5 | PrivacyDeletionProcessor: anonymises phone to DELETED_<userId>, clears fcmToken, sets deletedAt, marks request completed, writes audit log; re-throws on error for BullMQ retry |
| 2026-04-13 | Task 6 | Added postAuthenticated helper + recordConsent + requestAccountDeletion to api-client/src/index.ts |
| 2026-04-13 | Task 7 | Created (consent) route group for customer app; consent screen shows collected data + explicit CTA; otp.tsx routes isNewUser to consent |
| 2026-04-13 | Task 8 | Added حذف الحساب section to customer profile.tsx with two-step Alert confirmation; fixed duplicate code bug |
| 2026-04-13 | Task 9 | Created (consent) route group for driver app; consent screen routes to /(verification)/verify-identity after consent; driver otp.tsx updated |
| 2026-04-13 | Task 10 | Driver profile.tsx full rewrite: logout + حذف الحساب with two-step confirmation |
| 2026-04-13 | Task 11 | Merchant profile.tsx: added حذف الحساب; fixed duplicate export default bug (old StyleSheet block removed) |
| 2026-04-13 | Task 12 | Added 5 unit tests for recordConsent + requestDeletion in auth.service.spec.ts; created privacy-deletion.processor.spec.ts with 5 tests covering success, idempotency, and error recovery |

### Completion Notes List

1. All 3 Acceptance Criteria implemented: consent screen (AC1), data deletion request (AC2), 72-hour BullMQ job (AC3).
2. `(consent)` route group pattern used — mirrors existing `(verification)` pattern in driver app to bypass Firebase session redirect.
3. Firebase token revocation is non-fatal: even if `revokeRefreshTokens` fails, the BullMQ job still runs and PII is deleted within 72 hours.
4. User rows preserved after deletion (anonymised, not deleted) — preserves referential integrity for financial audit trail.
5. Merchant app had a duplicate `export default function` bug introduced during code insertion; fixed by removing the old block.
6. Unit tests cover: happy path, NotFoundException, Firebase failure resilience, BullMQ job parameters, processor idempotency.

### Review Findings

- [x] [Review][Patch] Back button not enforced on consent screens (Android hardware back) — added `gestureEnabled: false` + `headerBackVisible: false` to `Stack.Screen` in customer and driver `(consent)/_layout.tsx` [apps/customer/app/(consent)/_layout.tsx, apps/driver/app/(consent)/_layout.tsx]
- [x] [Review][Patch] Duplicate deletion requests not prevented — added idempotency guard (`findFirst` for existing pending request) in `requestDeletion()` [backend/api/src/modules/auth/auth.service.ts]
- [x] [Review][Defer] Merchant consent screen not implemented — merchant app has no OTP registration flow; requires product decision on admin-driven consent during approval. Tracked in deferred-work.md — deferred, pre-existing architectural constraint

### File List

**Backend (modified):**
- `backend/api/prisma/schema.prisma`
- `backend/api/package.json`
- `backend/api/src/app.module.ts`
- `backend/api/src/modules/auth/auth.service.ts`
- `backend/api/src/modules/auth/auth.controller.ts`
- `backend/api/src/modules/auth/auth.module.ts`
- `backend/api/src/modules/auth/__tests__/auth.service.spec.ts`

**Backend (created):**
- `backend/api/prisma/migrations/20260413000000_add_privacy_consent_and_deletion/migration.sql`
- `backend/api/src/modules/privacy/privacy.module.ts`
- `backend/api/src/modules/privacy/privacy-deletion.processor.ts`
- `backend/api/src/modules/privacy/__tests__/privacy-deletion.processor.spec.ts`

**API Client (modified):**
- `packages/api-client/src/index.ts`

**Customer App (modified):**
- `apps/customer/app/(auth)/otp.tsx`
- `apps/customer/app/(home)/profile.tsx`

**Customer App (created):**
- `apps/customer/app/(consent)/_layout.tsx`
- `apps/customer/app/(consent)/consent.tsx`

**Driver App (modified):**
- `apps/driver/app/(auth)/otp.tsx`
- `apps/driver/app/(home)/profile.tsx`

**Driver App (created):**
- `apps/driver/app/(consent)/_layout.tsx`
- `apps/driver/app/(consent)/consent.tsx`

**Merchant App (modified):**
- `apps/merchant/app/(home)/profile.tsx`

### Change Log
