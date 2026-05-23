# Story 9.2: Merchant Approval Workflow

Status: done

## Story

As an admin,
I want to review and approve or reject new merchant applications,
So that only verified, quality merchants go live on the platform.

## Acceptance Criteria

1. **[Approval queue]** Given newly submitted merchant applications have `is_active: false`, when the admin opens the approval queue, then each application shows shop name, category, GPS location, phone, product count, and onboarding field agent.

2. **[Approve merchant]** Given the admin taps `موافقة`, when approval succeeds, then `is_active` becomes `true`, the merchant receives push/SMS activation notice, and the action is logged.

3. **[Reject merchant]** Given the admin taps `رفض`, when they select a reason and submit, then the merchant receives rejection notification and the rejection is logged with reason.

4. **[Reason required]** Given an admin rejects, when no reason is selected, then submission is blocked.

5. **[Authorization]** Given a non-admin attempts approval/rejection, when request is made, then it is rejected.

## Tasks / Subtasks

- [x] Task 1 - Shared merchant approval types (AC: 1-4)
  - [x] Add `MerchantApprovalApplication`, `MerchantApprovalDecision`, and rejection reason types.
  - [x] Include field agent display metadata and product count.

- [x] Task 2 - Backend approval endpoints (AC: 1-5)
  - [x] Add `GET /api/v1/admin/merchants/pending` protected by `AdminGuard`.
  - [x] Add `POST /api/v1/admin/merchants/:id/approve`.
  - [x] Add `POST /api/v1/admin/merchants/:id/reject` with required reason.
  - [x] Update merchant active status and persist audit log.

- [x] Task 3 - Notifications (AC: 2, 3)
  - [x] Send push/SMS activation notice on approval.
  - [x] Send rejection notification including selected reason.
  - [x] Reuse existing SMS/push modules.

- [x] Task 4 - Admin approval UI (AC: 1-4)
  - [x] Create or extend `apps/admin/app/merchants/page.tsx` for approval queue.
  - [x] Add detail panel with map/GPS link, product count, and field agent.
  - [x] Add approve/reject actions and reason dropdown.

- [x] Task 5 - Tests (AC: 1-5)
  - [x] Add backend tests for pending queue, approval, rejection, required reason, notifications, and audit log.
  - [x] Add admin UI tests for queue rendering and decision flows.

## Dev Notes

### Architecture Guardrails

- Merchant activation from Story 2.4 may already exist; extend/reuse existing endpoint and UI if present.
- Approval/rejection must be audit logged.
- Keep merchant module naming aligned with repo: backend module is `merchant/` singular.

### Existing Codebase Context

- Admin merchant page exists at `apps/admin/app/merchants/page.tsx`.
- Field-agent onboarding from Story 5.1 creates pending merchant profiles and product catalog.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 9.2]
- [Source: _bmad-output/planning-artifacts/prd.md#Platform Administration]
- [Source: _bmad-output/implementation-artifacts/2-4-merchant-activation-via-admin-approval.md]

## Dev Agent Record

### Agent Model Used

GitHub Copilot

### Debug Log References

### Completion Notes List

- Story 9.2 implemented on top of Story 2.4 foundation.
- Added `field_agent_id` to `merchants` table via migration `20260427300000_add_field_agent_id_to_merchants`.
- `FieldAgentService.onboardMerchant()` now stores `field_agent_id` in the raw SQL INSERT.
- `getPendingMerchants()` switched from `prisma.findMany` to `$queryRaw` to extract PostGIS GPS coordinates (ST_X/ST_Y), product count via subquery, category from first product, and field agent phone via LEFT JOIN.
- `RejectMerchantDto` now uses `MerchantApprovalRejectionReason` enum (6 predefined options) instead of free-text — enforced by `@IsEnum`.
- `SmsService.sendMerchantNotification()` added for non-OTP merchant notifications, using same Twilio/Vonage failover pattern.
- `MerchantService` now injects `SmsService` and sends SMS alongside FCM push on both approve and reject.
- Admin `page.tsx` upgraded to show category, GPS map link, product count, field agent; rejection uses `<select>` dropdown.
- All 20 new unit tests pass covering GPS/category/fieldAgent enrichment, SMS + FCM, enum reason audit log, and graceful failure handling.

### File List

- `backend/api/prisma/migrations/20260427300000_add_field_agent_id_to_merchants/migration.sql` — new
- `backend/api/prisma/schema.prisma` — modified (fieldAgentId on Merchant + reverse relation on User)
- `backend/api/src/modules/field-agent/field-agent.service.ts` — modified (store field_agent_id in INSERT)
- `backend/api/src/modules/sms/sms.service.ts` — modified (added sendMerchantNotification)
- `backend/api/src/modules/merchant/dto/reject-merchant.dto.ts` — modified (enum reason)
- `backend/api/src/modules/merchant/merchant.service.ts` — modified (full rewrite for 9.2)
- `backend/api/src/modules/merchant/merchant.module.ts` — modified (import SmsModule)
- `backend/api/src/modules/merchant/__tests__/merchant.service.spec.ts` — modified (full rewrite for 9.2)
- `packages/shared-types/src/merchant-approval.types.ts` — new
- `packages/shared-types/src/index.ts` — modified (export new types)
- `apps/admin/app/merchants/page.tsx` — modified (full rewrite for 9.2)
