# Story 9.5: Manual Payout Override with Audit Log

Status: done

## Story

As an admin,
I want to manually override a driver's payout or merchant earnings record,
So that I can correct errors, resolve disputes, or handle exceptional cases.

## Acceptance Criteria

1. **[Override form]** Given an admin views driver or merchant earnings, when they tap `تعديل يدوي`, then a form appears with amount, reason dropdown, and free-text notes.

2. **[Secondary confirmation]** Given the admin submits, when they tap `تأكيد التعديل`, then the adjustment is applied.

3. **[Transaction record]** Given override succeeds, when persisted, then a `manual_adjustment` transaction records admin ID, target account, reason, amount, notes, and timestamp.

4. **[Balance update]** Given adjustment is applied, when account balance refreshes, then the balance reflects positive or negative adjustment.

5. **[User notification]** Given override succeeds, when notification sends, then affected user receives `تم تعديل رصيدك - تواصل مع الدعم إذا كان في سؤال`.

6. **[Audit visibility]** Given the adjustment appears in audit/history, when viewed, then it has a yellow `تعديل يدوي` badge.

7. **[Authorization]** Given non-admin request, when override is attempted, then it is rejected.

## Tasks / Subtasks

- [x] Task 1 - Shared manual adjustment types (AC: 1-7)
  - [x] Add `ManualPayoutAdjustmentRequest`, `ManualAdjustmentReason`, `ManualAdjustmentTransaction`, and response types.
  - [x] Include target type: driver or merchant.

- [x] Task 2 - Backend override endpoint (AC: 2-4, 7)
  - [x] Add admin-only endpoint for manual payout/earnings adjustment.
  - [x] Validate amount, reason, notes length, target account, and admin authorization.
  - [x] Apply balance update and transaction record atomically.
  - [x] Prevent adjustments that violate configured business constraints if any.

- [x] Task 3 - Audit and notification (AC: 5, 6)
  - [x] Write immutable audit log and transaction record.
  - [x] Send push notification to affected driver/merchant.
  - [x] Expose manual adjustment badge in audit/transaction history responses.

- [x] Task 4 - Admin UI (AC: 1, 2, 6)
  - [x] Add manual adjustment action to driver/merchant earnings views.
  - [x] Build reason dropdown, amount field, notes, secondary confirmation, and success/error states.
  - [x] Render manual adjustment badge in history.

- [x] Task 5 - Tests (AC: 1-7)
  - [x] Add backend tests for auth, amount validation, required reason/notes, atomic balance update, transaction record, notification, and audit badge.
  - [x] Add admin UI tests for form validation and secondary confirmation.

## Dev Notes

### Architecture Guardrails

- Adjustments affect money and must be atomic and auditable.
- Do not overwrite original automated transaction records; append a separate manual adjustment.
- Use precise money representation consistent with payments/cashout.

### Existing Codebase Context

- Driver cashout and merchant earnings stories introduce the balances this story adjusts.
- Admin driver page exists at `apps/admin/app/drivers/page.tsx`.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 9.5]
- [Source: _bmad-output/planning-artifacts/prd.md#Platform Administration]
- [Source: _bmad-output/planning-artifacts/architecture.md#Payment Reconciliation]

## Dev Agent Record

### Agent Model Used

GitHub Copilot (Claude Sonnet 4.6)

### Debug Log References

### Completion Notes List

- Added `ManualPayoutAdjustmentRequest`, `ManualAdjustmentReason`, `ManualAdjustmentTransaction`, `ManualPayoutAdjustmentResponse`, and `ADJUSTMENT_REASON_LABELS` to shared-types.
- Added `walletBalanceEGP` field to Merchant model (needed for merchant earnings adjustments; drivers already had this field from Story 6.4).
- Added `ManualPayoutAdjustment` Prisma model — immutable, append-only; never overwrites existing automated transaction records.
- Added `User.payoutAdjustments` relation in Prisma schema.
- Created migration `20260427500000_add_manual_payout_adjustments`.
- Created `PayoutAdjustmentModule` with controller, service, and module file under `backend/api/src/modules/payout-adjustment/`.
- `POST /api/v1/admin/payout/adjustment` — applies atomic balance update + immutable adjustment record.
- `GET /api/v1/admin/payout/adjustment/history?targetType=&targetId=` — returns adjustment history for AC6 badge rendering.
- Both endpoints protected by `AdminGuard` (AC7).
- Push notification sent to affected driver/merchant via `FcmService` (non-blocking, AC5).
- Registered `PayoutAdjustmentModule` in `AppModule`.
- Updated `apps/admin/app/drivers/page.tsx` — full driver list with per-driver manual adjustment form (amount, reason dropdown, notes, secondary confirmation warning) + yellow 'تعديل يدوي' badge history.
- Updated `apps/admin/app/merchants/page.tsx` — added merchant adjustment form and history badge alongside existing approval workflow.
- Unit tests cover: auth rejection (AC7), all input validations, driver & merchant atomic balance update (AC4), adjustment record creation (AC3), FCM notifications (AC5), history query (AC6).

### File List

- `packages/shared-types/src/payout-adjustment.types.ts` (new)
- `packages/shared-types/src/index.ts` (modified)
- `backend/api/prisma/schema.prisma` (modified)
- `backend/api/prisma/migrations/20260427500000_add_manual_payout_adjustments/migration.sql` (new)
- `backend/api/src/modules/payout-adjustment/payout-adjustment.service.ts` (new)
- `backend/api/src/modules/payout-adjustment/payout-adjustment.controller.ts` (new)
- `backend/api/src/modules/payout-adjustment/payout-adjustment.module.ts` (new)
- `backend/api/src/modules/payout-adjustment/__tests__/payout-adjustment.service.spec.ts` (new)
- `backend/api/src/app.module.ts` (modified)
- `apps/admin/app/drivers/page.tsx` (modified)
- `apps/admin/app/merchants/page.tsx` (modified)
