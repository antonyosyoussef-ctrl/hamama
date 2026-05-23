# Story 8.2: Subscription Tier Display & Feature Comparison

Status: done

## Story

As a merchant,
I want to see my current subscription tier and what each tier offers,
So that I can understand the value of upgrading and what I am paying for.

## Acceptance Criteria

1. **[Current tier]** Given a merchant opens the subscription screen, when it loads, then their current tier is highlighted as `تجريبي 7 أيام`, `أساسي`, or `بريميوم` with renewal/trial remaining date.

2. **[Feature comparison]** Given the screen loads, when tiers render, then a comparison table shows product limit, commission rate, priority listing, and any MVP-supported features for each tier.

3. **[Upgrade CTA]** Given a merchant on Basic or trial views Premium, when eligible, then `ترقية للبريميوم` CTA is visible.

4. **[Payment sheet]** Given the merchant taps upgrade, when the flow starts, then Paymob subscription payment sheet or checkout is opened.

5. **[Admin tier changes]** Given an admin manually upgrades/downgrades a merchant, when the merchant refreshes the screen, then current tier updates accurately.

6. **[No order disruption during active subscription]** Given the merchant has an active subscription or trial, when they open order screens, then subscription UI does not block order handling.

## Tasks / Subtasks

- [x] Task 1 - Shared subscription types (AC: 1-5)
  - [x] Add `MerchantSubscriptionTier`, `MerchantSubscriptionStatus`, `TierFeature`, and response types.
  - [x] Export from `packages/shared-types/src/subscription.types.ts` and `index.ts`.

- [x] Task 2 - Backend subscription endpoints (AC: 1, 3, 4, 5)
  - [x] Add `GET /api/v1/merchant/subscription` protected by `MerchantGuard`.
  - [x] Add `POST /api/v1/merchant/subscription/upgrade` — delegates payment creation to Paymob service.
  - [x] Add `POST /api/v1/merchant/subscription/webhook` — Paymob callback (IP + HMAC protected).
  - [x] Add `PATCH /api/v1/admin/merchants/:id/subscription-tier` — admin tier update.
  - [x] Log manual/admin tier changes to `MerchantSubscriptionAuditLog`.

- [x] Task 3 - Merchant subscription UI (AC: 1-4, 6)
  - [x] Create `apps/merchant/app/(home)/subscription.tsx`.
  - [x] Render current tier, days remaining, comparison table, and upgrade CTA.
  - [x] Use Arabic copy and keep controls simple for merchant users.
  - [x] Added screen to `(home)/_layout.tsx`.

- [x] Task 4 - Paymob payment integration (AC: 4)
  - [x] Reuse existing Paymob module/config from payment stories.
  - [x] Sandbox/production keys separated by environment (`PAYMOB_SUBSCRIPTION_INTEGRATION_ID`).
  - [x] Handle success, failure, retry, and pending activation states in webhook.

- [x] Task 5 - Tests (AC: 1-6)
  - [x] Backend tests: `merchant-subscription.service.spec.ts` — tier fetch, upgrade eligibility, Paymob initiation, admin tier update, HMAC validation.
  - [x] Merchant UI tests: `subscription.spec.tsx` — tier highlight, comparison, CTA visibility, payment flow, error/retry.

## Dev Notes

### Architecture Guardrails

- Do not hardcode live subscription prices in the app if backend/config can supply them.
- Reuse Paymob service; avoid a separate subscription payment integration.
- Manual admin tier changes must be auditable.

### Existing Codebase Context

- Paymob integration exists under `backend/api/src/modules/payments/` from Epic 4.
- Admin app exists under `apps/admin/app/` and will gain more tier-management screens in Epic 9.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 8.2]
- [Source: _bmad-output/planning-artifacts/prd.md#Merchant Subscription & Revenue Tracking]
- [Source: _bmad-output/planning-artifacts/architecture.md#Payments]

## Dev Agent Record

### Agent Model Used

GitHub Copilot (Claude Sonnet 4.6)

### Debug Log References

### Completion Notes List

- Prisma: Added `MerchantTierEnum`, `MerchantSubscriptionStatusEnum` enums; added `subscriptionTier`, `subscriptionStatus`, `trialStartedAt`, `subscriptionExpiresAt` fields to `Merchant` model; added `MerchantSubscriptionAuditLog` model.
- Migration: `20260427200000_add_merchant_subscription`.
- Shared types: `packages/shared-types/src/subscription.types.ts` with `MerchantSubscriptionTier`, `MerchantSubscriptionStatus`, `TierFeature`, `TierDetails`, `MerchantSubscriptionResponse`, `SubscriptionUpgradeInitResponse`.
- Backend module: `merchant-subscription/` with controller (merchant + admin routes), service, DTO, and module registered in `app.module.ts`.
- Paymob: `PaymobService` now exported from `PaymentsModule` for reuse; subscription upgrade uses `PAYMOB_SUBSCRIPTION_INTEGRATION_ID` env var (falls back to vodafone integration).
- API client: `getMerchantSubscription`, `initiateSubscriptionUpgrade` functions added.
- UI: `apps/merchant/app/(home)/subscription.tsx` — tier card, comparison table, upgrade CTA, pull-to-refresh, skeleton, error/retry.
- Layout: `subscription` screen registered in `(home)/_layout.tsx`.

### File List

- `backend/api/prisma/schema.prisma` (modified)
- `backend/api/prisma/migrations/20260427200000_add_merchant_subscription/migration.sql` (created)
- `packages/shared-types/src/subscription.types.ts` (created)
- `packages/shared-types/src/index.ts` (modified)
- `backend/api/src/modules/merchant-subscription/merchant-subscription.service.ts` (created)
- `backend/api/src/modules/merchant-subscription/merchant-subscription.controller.ts` (created)
- `backend/api/src/modules/merchant-subscription/merchant-subscription.module.ts` (created)
- `backend/api/src/modules/merchant-subscription/dto/update-subscription-tier.dto.ts` (created)
- `backend/api/src/modules/merchant-subscription/__tests__/merchant-subscription.service.spec.ts` (created)
- `backend/api/src/modules/payments/payments.module.ts` (modified — export PaymobService)
- `backend/api/src/app.module.ts` (modified)
- `packages/api-client/src/index.ts` (modified)
- `apps/merchant/app/(home)/subscription.tsx` (created)
- `apps/merchant/app/(home)/_layout.tsx` (modified)
- `apps/merchant/__tests__/subscription.spec.tsx` (created)
