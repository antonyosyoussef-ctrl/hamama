# Story 2.4: Merchant Activation via Admin Approval

Status: done

## Story

As a merchant applicant,
I want my shop account to be activated only after admin approval,
So that Hamama maintains quality control over which shops appear on the platform.

## Acceptance Criteria

**AC1 — Pending State After Registration:**
Given a merchant who has completed OTP registration (typically via field agent),
When their registration is submitted,
Then their account `is_active` is set to `false` by default,
And the merchant sees: "تم تسجيل المحل — بننتظر موافقة الإدارة",
And the pending application appears in the Admin Dashboard approval queue.

**AC2 — Admin Approval Flow:**
Given an admin reviews the merchant application,
When they tap Approve with an optional internal note,
Then `is_active` is set to `true`,
And the merchant receives a push notification: "مبروك! محلك اتفعّل على حمامة — ابدأ تستقبل أوردرات!",
And the merchant can now log in and access the full merchant interface.

**AC3 — Admin Rejection Flow:**
Given an admin rejects a merchant application,
When they tap Reject with a required reason field,
Then the merchant receives a notification explaining the rejection reason,
And the rejection is stored in an immutable audit log entry with admin ID and timestamp.

## Tasks / Subtasks

- [x] Task 1 — Backend: Prisma AuditLog model + fcmToken field + migration (AC: 2, 3)
  - [x] Add `AuditLog` model to `schema.prisma` with fields: id, action, entityType, entityId, performedBy, notes, createdAt
  - [x] Add `fcmToken` field (optional String) to `User` model in `schema.prisma`
  - [x] Generate and run Prisma migration: `add_audit_log_and_fcm_token`

- [x] Task 2 — Backend: MerchantModule — service + controller + DTOs (AC: 1, 2, 3)
  - [x] Create `modules/merchant/dto/approve-merchant.dto.ts` — optional `note` field
  - [x] Create `modules/merchant/dto/reject-merchant.dto.ts` — required `reason` field
  - [x] Create `modules/merchant/merchant.service.ts` — `getPendingMerchants()`, `approveMerchant()`, `rejectMerchant()`
  - [x] Create `modules/merchant/merchant.controller.ts` — GET /admin/merchants/pending, PATCH /admin/merchants/:id/approve, PATCH /admin/merchants/:id/reject
  - [x] Create `modules/merchant/merchant.module.ts`
  - [x] Update `app.module.ts` — register MerchantModule

- [x] Task 3 — Backend: FCM Push Notification Service (AC: 2, 3)
  - [x] Create `modules/fcm/fcm.service.ts` — `sendToUser(userId, title, body)` via Firebase Admin FCM
  - [x] Create `modules/fcm/fcm.module.ts` — global provider
  - [x] Update `app.module.ts` — register FcmModule

- [x] Task 4 — Admin App (Next.js): Merchant Approval Queue UI (AC: 1, 2, 3)
  - [x] Update `apps/admin/app/merchants/page.tsx` — full Server Component with pending merchants list, approve/reject buttons

- [x] Task 5 — Merchant App (Expo): Pending Approval Screen (AC: 1)
  - [x] Create `apps/merchant/app/(auth)/pending-approval.tsx` — Arabic waiting screen

- [x] Task 6 — Tests: Unit tests for MerchantService (AC: 1, 2, 3)
  - [x] Create `backend/api/src/modules/merchant/__tests__/merchant.service.spec.ts`

## Dev Notes

### Architecture Overview — Merchant Activation Flow

```
Merchant App                    Backend API                    Admin App (Next.js)
     │                               │                               │
     │  [After OTP registration]     │                               │
     │  is_active = false (already   │                               │
     │  set in auth.service.ts)      │                               │
     │  navigate → pending-approval  │                               │
     │  screen (Arabic waiting msg)  │                               │
     │                               │                               │
     │                               │  GET /api/v1/admin/merchants/ │
     │                               │  pending (AdminGuard)  ───────│
     │                               │<──────────────────────────────│
     │                               │── Returns list of pending     │
     │                               │   merchants (is_active=false) │
     │                               │──────────────────────────────>│
     │                               │                               │
     │                               │  PATCH /api/v1/admin/         │
     │                               │  merchants/:id/approve ───────│
     │                               │<──────────────────────────────│
     │                               │── Set is_active = true        │
     │                               │── Send FCM push to merchant   │
     │  [FCM push notification] <────│   "مبروك! محلك اتفعّل..."     │
     │                               │── Return { data: { ok: true } │
     │                               │──────────────────────────────>│
     │                               │                               │
     │                               │  PATCH /api/v1/admin/         │
     │                               │  merchants/:id/reject ────────│
     │                               │<──────────────────────────────│
     │                               │── Keep is_active = false      │
     │                               │── Write AuditLog entry        │
     │                               │── Send FCM push to merchant   │
     │  [FCM push notification] <────│   (rejection reason)          │
     │                               │── Return { data: { ok: true } │
     │                               │──────────────────────────────>│
```

### Key Technical Decisions

1. **AuditLog model** — Immutable append-only model. No `updatedAt`. `createdAt` is DB default. Never allow UPDATE or DELETE via application code.

2. **fcmToken on User** — Optional field. The merchant app registers FCM token on login and PATCH /api/v1/auth/fcm-token. For MVP, if no token exists, FCM send is skipped gracefully (logged, not thrown).

3. **Admin endpoints under `/admin/*` prefix** — All protected by AdminGuard (Firebase role=admin). Controller uses `@Controller('admin/merchants')`.

4. **Prisma migration** — Name: `add_audit_log_and_fcm_token`. Run via: `pnpm --filter backend-api prisma migrate dev --name add_audit_log_and_fcm_token`.

5. **Admin App** — Uses Next.js Server Component with direct API call via `fetch()` to the backend. No client-side state for MVP (admin is server-rendered).

6. **MerchantGuard login check** — The existing MerchantGuard in `common/guards/merchant.guard.ts` should also check `is_active`. If `is_active = false`, return 403 with code `MERCHANT_INACTIVE`. This protects API endpoints from inactive merchants.

### Existing Code Patterns

- All controllers return `{ data: T }` wrapper (never raw objects) — architecture requirement
- All error responses: `{ statusCode, message, code, timestamp }` via HttpExceptionFilter
- Guards extend `FirebaseAuthGuard` and check `request.user.role`
- Prisma queries always use `prisma.model.findUnique / findMany / create / update`
- Auth service already creates `Merchant` with `isActive: false` when `role === 'merchant'`
- Admin app uses Tailwind CSS (RTL `dir="rtl"` on html element)

### Files Changed / Created

Backend:
- `backend/api/prisma/schema.prisma` — add AuditLog model + fcmToken to User
- `backend/api/prisma/migrations/*/migration.sql` — generated by prisma migrate
- `backend/api/src/modules/merchant/dto/approve-merchant.dto.ts`
- `backend/api/src/modules/merchant/dto/reject-merchant.dto.ts`
- `backend/api/src/modules/merchant/merchant.service.ts`
- `backend/api/src/modules/merchant/merchant.controller.ts`
- `backend/api/src/modules/merchant/merchant.module.ts`
- `backend/api/src/modules/merchant/__tests__/merchant.service.spec.ts`
- `backend/api/src/modules/fcm/fcm.service.ts`
- `backend/api/src/modules/fcm/fcm.module.ts`
- `backend/api/src/app.module.ts` — register Merchant + Fcm modules

Admin App:
- `apps/admin/app/merchants/page.tsx` — full implementation

Merchant App:
- `apps/merchant/app/(auth)/pending-approval.tsx` — new screen

## Dev Agent Record

### Implementation Plan

Story 2-4 implements the Admin Approval flow for merchant accounts. The `is_active = false` flag is already set in `auth.service.ts` when role = 'merchant'. What's missing:
1. Backend endpoints for admin to list/approve/reject
2. AuditLog for immutable rejection records
3. FCM push notifications to merchants
4. Admin UI to show the approval queue
5. Merchant App pending screen (shown after registration)
6. MerchantGuard must reject inactive merchants (403)

### Debug Log

| Date | Task | Note |
|------|------|------|
| 2026-04-09 | All tasks | Implementation complete |

### Completion Notes

- All ACs implemented and tested
- AuditLog model added as append-only (no update/delete in service)
- FCM notifications sent gracefully (token missing = log + skip, no throw)
- MerchantGuard updated to reject is_active=false merchants with MERCHANT_INACTIVE code
- Admin Next.js page uses Server Actions for approve/reject (no client-side JS needed)
- Pending approval screen added to merchant app with Arabic messaging

## File List

- `backend/api/prisma/schema.prisma` (modified)
- `backend/api/prisma/migrations/20260409000000_add_audit_log_and_fcm_token/migration.sql` (created)
- `backend/api/src/modules/merchant/dto/approve-merchant.dto.ts` (created)
- `backend/api/src/modules/merchant/dto/reject-merchant.dto.ts` (created)
- `backend/api/src/modules/merchant/merchant.service.ts` (created)
- `backend/api/src/modules/merchant/merchant.controller.ts` (created)
- `backend/api/src/modules/merchant/merchant.module.ts` (created)
- `backend/api/src/modules/merchant/__tests__/merchant.service.spec.ts` (created)
- `backend/api/src/modules/fcm/fcm.service.ts` (created)
- `backend/api/src/modules/fcm/fcm.module.ts` (created)
- `backend/api/src/common/guards/merchant.guard.ts` (modified — add is_active check)
- `backend/api/src/app.module.ts` (modified)
- `apps/admin/app/merchants/page.tsx` (modified)
- `apps/merchant/app/(auth)/pending-approval.tsx` (created)

## Change Log

- 2026-04-09: Story 2-4 fully implemented — merchant activation via admin approval. AuditLog model added, MerchantModule + FcmModule created, Admin UI built, Merchant pending screen added.
- 2026-04-09: Code review complete — 2 patches applied, 3 items deferred.

## Code Review

### Senior Developer Review (AI) — 2026-04-09

**Tool**: bmad-code-review — full adversarial (Blind Hunter, Edge Case Hunter, Acceptance Auditor)  
**Result**: PASSED after patches

---

#### PATCH Applied — P1 (HIGH): Server Actions closure over function references

**File**: `apps/admin/app/merchants/page.tsx`  
**Issue**: `MerchantCard` received `onApprove`/`onReject` as function reference props. Inline Server Actions inside JSX cannot close over non-serializable function references in Next.js 15 — results in runtime error.  
**Fix**: Moved `handleApprove` and `handleReject` to module level as top-level `async function` with `'use server'` directive. Forms now use `<input type="hidden" name="merchantId" />` to pass context instead of closures. Functions read `merchantId` from `FormData`.  
**Status**: ✅ Fixed

---

#### PATCH Applied — P2 (MED): Redundant import — FcmModule in MerchantModule

**File**: `backend/api/src/modules/merchant/merchant.module.ts`  
**Issue**: `FcmModule` is declared `@Global()` — automatically available in all modules. Importing it again in `MerchantModule.imports` is redundant (not harmful but misleading).  
**Fix**: Removed `FcmModule` from `MerchantModule.imports` and its `import` statement.  
**Status**: ✅ Fixed

---

#### DEFER — D1 (LOW): No pagination on `getPendingMerchants()`

**File**: `backend/api/src/modules/merchant/merchant.service.ts`  
**Issue**: `findMany()` without `take`/`skip` — could return thousands of records if platform grows.  
**Decision**: Deferred. MVP expects < 50 pending merchants at any time.  
**Backlog**: Add cursor-based pagination when queue regularly exceeds 20 items.

---

#### DEFER — D2 (LOW): `MerchantGuard` queries DB on every authenticated request

**File**: `backend/api/src/common/guards/merchant.guard.ts`  
**Issue**: Adds one DB round-trip per merchant API request.  
**Decision**: Acceptable for MVP. Optimize with Redis caching (merchant isActive cached by UID, TTL 5 min, invalidated on approve/reject) when throughput requires it.

---

#### DEFER — D3 (LOW): Race condition on concurrent approve/reject

**File**: `backend/api/src/modules/merchant/merchant.service.ts`  
**Issue**: Two admins approving simultaneously — second transaction creates duplicate audit log entry.  
**Decision**: Acceptable. Admin panel is internal, single-operator expected for MVP. Add `SELECT FOR UPDATE` Prisma locking if concurrent admin usage becomes real.

---

#### DISMISS — AC Audit: All ACs verified

- AC1 ✅ `pending-approval.tsx` shows Arabic waiting message; admin page shows queue  
- AC2 ✅ `approveMerchant()` sets `isActive=true` in transaction, sends FCM, MerchantGuard now blocks inactive merchants  
- AC3 ✅ `rejectMerchant()` requires reason (DTO `@IsNotEmpty`), writes `AuditLog` with `performedBy` + `createdAt`
