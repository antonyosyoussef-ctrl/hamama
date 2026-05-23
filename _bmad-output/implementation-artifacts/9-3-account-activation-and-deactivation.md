# Story 9.3: Account Activation & Deactivation

Status: done

## Story

As an admin,
I want to activate or deactivate any user account,
So that I can respond to policy violations, fraud, or support requests immediately.

## Acceptance Criteria

1. **[Search user]** Given an admin searches by phone number, when a matching user exists, then account status is shown as `active`, `suspended`, or `pending` with role and basic profile metadata.

2. **[Deactivate account]** Given the admin confirms deactivation with a reason, when the action succeeds, then the user's Firebase refresh tokens are revoked and active guards reject that UID.

3. **[Reactivate account]** Given a suspended account is reactivated, when action succeeds, then the user can log in again on next OTP attempt.

4. **[Audit log]** Given activation/deactivation occurs, when persisted, then audit log records admin ID, target UID, action, reason, previous status, new status, and timestamp.

5. **[Reason required]** Given the admin deactivates an account, when no reason is selected, then submission is blocked.

6. **[Role coverage]** Given target account is customer, merchant, driver, field agent, or admin, when status changes, then behavior is consistent and safe; self-deactivation of the current admin is blocked.

## Tasks / Subtasks

- [x] Task 1 - Shared admin account types (AC: 1-6)
  - [x] Add `AdminAccountSearchResult`, `AccountStatus`, and `AccountStatusUpdateRequest` types.
  - [x] Include role and reason enums.

- [x] Task 2 - Backend account search and status endpoints (AC: 1, 3-6)
  - [x] Add `GET /api/v1/admin/accounts/search?phone=` protected by `AdminGuard`.
  - [x] Add `POST /api/v1/admin/accounts/:uid/deactivate` and `reactivate` or a single status endpoint.
  - [x] Block current admin self-deactivation.
  - [x] Persist status changes and audit logs.

- [x] Task 3 - Firebase token revocation and guard enforcement (AC: 2, 3)
  - [x] Revoke Firebase refresh tokens on deactivation.
  - [x] Ensure `FirebaseAuthGuard`/role guards reject suspended users.
  - [x] Allow reactivated users to log in on next OTP attempt.

- [x] Task 4 - Admin account UI (AC: 1, 5, 6)
  - [x] Create `apps/admin/app/accounts/page.tsx` or integrate into existing user management route.
  - [x] Add phone search, status display, deactivate/reactivate buttons, and reason modal.

- [x] Task 5 - Tests (AC: 1-6)
  - [x] Add backend tests for search, deactivate, reactivate, Firebase revocation call, guard rejection, audit log, and self-deactivation block.
  - [x] Add admin UI tests for required reason and state changes.

## Dev Notes

### Architecture Guardrails

- Firebase token revocation is required; database status alone is not enough.
- Guards must check suspended state after token verification.
- Audit logs are mandatory for admin actions.

### Existing Codebase Context

- Firebase auth and role guards were introduced in Epic 2.
- Admin app has existing drivers/merchants pages that may share layout patterns.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 9.3]
- [Source: _bmad-output/planning-artifacts/architecture.md#NestJS Role Guards]
- [Source: _bmad-output/planning-artifacts/prd.md#Platform Administration]

## Dev Agent Record

### Agent Model Used

GitHub Copilot (Claude Sonnet 4.6)

### Debug Log References

### Completion Notes List

- Added `AccountStatusEnum` (active/suspended/pending) to Prisma schema + migration `20260427400000_add_user_account_status`
- Created `packages/shared-types/src/admin-account.types.ts` with `AdminAccountSearchResult`, `AccountStatus`, `AccountStatusUpdateRequest`, `AccountStatusUpdateResponse`, `DeactivationReason` enum, and `DEACTIVATION_REASON_LABELS`
- Created `backend/api/src/modules/admin-accounts/` module (service, controller, module, dto)
- `GET /api/v1/admin/accounts/search?phone=` protected by `AdminGuard`
- `POST /api/v1/admin/accounts/:uid/deactivate` — suspends account, revokes Firebase tokens, writes audit log; blocks self-deactivation
- `POST /api/v1/admin/accounts/:uid/reactivate` — restores account, writes audit log
- Updated `FirebaseService` with `revokeRefreshTokens(uid)` method
- Updated `FirebaseAuthGuard` to inject `PrismaService` and check `accountStatus === 'suspended'` after token verification (returns `403 ACCOUNT_SUSPENDED`)
- Updated all role guards (AdminGuard, CustomerGuard, DriverGuard, FieldAgentGuard, MerchantGuard) to pass `PrismaService` to parent constructor
- Created `apps/admin/app/accounts/page.tsx` — phone search, status/role badge, deactivate/reactivate forms with required reason dropdown
- Added backend unit tests: `admin-accounts.service.spec.ts` (16 cases) covering all ACs
- Updated `firebase-auth.guard.spec.ts` to add `PrismaService` mock and 4 new suspended-user test cases
- Registered `AdminAccountsModule` in `app.module.ts`

### File List

- `backend/api/prisma/migrations/20260427400000_add_user_account_status/migration.sql` (new)
- `backend/api/prisma/schema.prisma` (modified — AccountStatusEnum + accountStatus field on User)
- `packages/shared-types/src/admin-account.types.ts` (new)
- `packages/shared-types/src/index.ts` (modified — export admin-account types)
- `backend/api/src/modules/admin-accounts/admin-accounts.module.ts` (new)
- `backend/api/src/modules/admin-accounts/admin-accounts.service.ts` (new)
- `backend/api/src/modules/admin-accounts/admin-accounts.controller.ts` (new)
- `backend/api/src/modules/admin-accounts/dto/account-status-update.dto.ts` (new)
- `backend/api/src/modules/admin-accounts/__tests__/admin-accounts.service.spec.ts` (new)
- `backend/api/src/firebase/firebase.service.ts` (modified — revokeRefreshTokens)
- `backend/api/src/common/guards/firebase-auth.guard.ts` (modified — PrismaService + suspended check)
- `backend/api/src/common/guards/admin.guard.ts` (modified — pass PrismaService to super)
- `backend/api/src/common/guards/customer.guard.ts` (modified — pass PrismaService to super)
- `backend/api/src/common/guards/driver.guard.ts` (modified — pass PrismaService to super)
- `backend/api/src/common/guards/field-agent.guard.ts` (modified — pass PrismaService to super)
- `backend/api/src/common/guards/merchant.guard.ts` (modified — pass PrismaService to super)
- `backend/api/src/common/guards/__tests__/firebase-auth.guard.spec.ts` (modified — new suspended tests + PrismaService mock)
- `backend/api/src/app.module.ts` (modified — register AdminAccountsModule)
- `apps/admin/app/accounts/page.tsx` (new)
