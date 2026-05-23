# Story 7.5: Senior Profile — Trusted Driver Routing & Remote Notification

Status: done

## Story

As a senior customer or a family member registering on their behalf,
I want to mark the profile as senior and register a trusted family phone for delivery notifications,
So that the customer gets trusted drivers and the family knows when the order arrives.

## Acceptance Criteria

1. **[Senior profile setting]** Given a customer opens profile settings, when they toggle `أنا كبير سن`, then `is_senior` is saved and a trusted family phone field appears.

2. **[Trusted phone validation]** Given a trusted family phone is entered, when it is saved, then the phone is validated for Egyptian mobile format and stored securely.

3. **[Hard driver eligibility]** Given a senior customer places an order, when driver assignment runs, then only drivers with `is_verified = true` and `average_rating >= 4.9` are eligible; this is a hard filter, not only a priority sort.

4. **[Driver delivery note]** Given a senior customer's order is assigned, when the driver views the delivery card, then it shows `عميل كبير سن - اطرق الباب بهدوء`.

5. **[Remote notification]** Given a senior customer's order is delivered, when delivery is confirmed, then a push/SMS notification is sent to the trusted family phone with merchant/product/customer context.

6. **[Privacy and consent]** Given a family phone is stored, when the user saves settings, then consent copy is clear and the phone can be removed later.

## Tasks / Subtasks

- [x] Task 1 - Shared senior profile types (AC: 1, 2, 6)
  - [x] Add `SeniorProfileSettings`, trusted contact, and update response types to customer shared types.
  - [x] Include safe display formatting for trusted phone.

- [x] Task 2 - Backend customer profile update (AC: 1, 2, 6)
  - [x] Add/update customer profile endpoint protected by `CustomerGuard`.
  - [x] Validate Egyptian phone format and allow removal of trusted phone.
  - [x] Store senior flag and trusted contact with PII safeguards.

- [x] Task 3 - Driver assignment filter (AC: 3)
  - [x] Update assignment service to hard-filter senior orders to verified drivers with average rating >= 4.9.
  - [x] Apply VIP/Star priority from Story 6.7 only after hard eligibility is satisfied.
  - [x] Add fallback/ops handling when no eligible drivers are available.

- [x] Task 4 - Driver and delivery notifications (AC: 4, 5)
  - [x] Add senior note to driver route/delivery card payloads.
  - [x] Send trusted contact notification when Story 6.3 delivery confirmation succeeds.
  - [x] Reuse SMS/push modules and avoid exposing unnecessary order details.

- [x] Task 5 - Customer profile UI (AC: 1, 2, 6)
  - [x] Add senior settings controls to customer profile/settings screen.
  - [x] Use Arabic labels, clear consent copy, and accessible input/toggle behavior.

- [x] Task 6 - Tests (AC: 1-6)
  - [x] Add backend tests for profile update, phone validation, trusted contact removal, senior assignment filter, and remote notification.
  - [x] Add customer UI tests for toggle, phone field, validation, and removal.

## Dev Notes

### Architecture Guardrails

- Senior driver routing is safety-critical; implement as hard backend eligibility, not client-only UI guidance.
- Treat trusted contact phone as PII under privacy/deletion requirements.
- Ensure data deletion from Story 2.6 removes trusted contact data.

### Existing Codebase Context

- Customer profile and address screens exist under `apps/customer/app/(home)/profile.tsx` and `(profile)` routes.
- SMS modules exist under backend `sms/`; FCM/push modules may own push notification sending.
- Driver verification status comes from Epic 2 driver identity verification.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 7.5]
- [Source: _bmad-output/planning-artifacts/prd.md#Trust, Safety & Referrals]
- [Source: _bmad-output/planning-artifacts/architecture.md#Authentication & Security]

## Dev Agent Record

### Agent Model Used

GitHub Copilot (Claude Sonnet 4.6)

### Debug Log References

### Completion Notes List

- `trusted_contact_phone` added to Prisma schema (`User` model) and migration `20260427100000_senior_profile_trusted_contact`.
- `isSenior` already existed on `User` from Story 6.6; no duplicate migration needed.
- Senior driver hard-filter is implemented as a `BadRequestException` in `assignDriver()` — fully backend-enforced, not client-side.
- Fallback for no eligible senior drivers: ops must manually assign via admin or wait for an eligible driver to come online (error code `DRIVER_NOT_ELIGIBLE_FOR_SENIOR` surfaces to the assignment caller).
- Trusted contact SMS is fire-and-forget; failure is logged but never blocks the delivery response.
- `trustedContactPhone` is never returned in raw form to the client — always masked (`maskPhone()`).
- Data deletion (Story 2.6) will cascade-delete `trusted_contact_phone` because it lives on the `users` row.

### File List

- `packages/shared-types/src/customer.types.ts` — added `isSenior`, `trustedContactPhone`, `UpdateSeniorProfileRequest`, `UpdateSeniorProfileResponse`
- `packages/shared-types/src/driver.types.ts` — added `seniorNote?: string` to `DriverRoute`
- `backend/api/prisma/schema.prisma` — added `trustedContactPhone` to `User` model
- `backend/api/prisma/migrations/20260427100000_senior_profile_trusted_contact/migration.sql` — new migration
- `backend/api/src/modules/customers/dto/update-senior-profile.dto.ts` — new DTO with Egyptian phone regex
- `backend/api/src/modules/customers/customers.service.ts` — added `updateSeniorProfile()`
- `backend/api/src/modules/customers/customers.controller.ts` — added `PATCH customers/me/profile`
- `backend/api/src/modules/sms/sms.service.ts` — added `sendTrustedContactNotification()`
- `backend/api/src/modules/orders/orders.module.ts` — imported `SmsModule`
- `backend/api/src/modules/orders/orders.service.ts` — senior hard-filter in `assignDriver()`, `seniorNote` in route, trusted contact SMS in `deliverOrder()`
- `apps/customer/app/(home)/profile.tsx` — senior toggle, trusted phone input, consent copy, save/remove handlers
- `backend/api/src/modules/customers/__tests__/senior-profile.service.spec.ts` — new
- `backend/api/src/modules/orders/__tests__/senior-assign-driver.service.spec.ts` — new
- `backend/api/src/modules/orders/__tests__/senior-deliver-order.service.spec.ts` — new
- `apps/customer/__tests__/senior-profile.test.tsx` — new
