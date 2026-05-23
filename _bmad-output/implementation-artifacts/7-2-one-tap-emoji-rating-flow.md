# Story 7.2: One-Tap Emoji Rating Flow

Status: done

## Story

As a customer,
I want to rate my delivery experience with a single emoji tap after delivery,
So that I can give feedback in under 3 seconds without filling out a form.

## Acceptance Criteria

1. **[Automatic prompt]** Given an order transitions to `delivered`, when the customer next opens the app, then a rating bottom sheet appears automatically with five emoji options.

2. **[One-tap submit]** Given the customer taps an emoji, when `POST /api/v1/orders/:id/rate` succeeds, then the rating is saved, a brief thank-you animation plays, and the sheet dismisses.

3. **[No nag loop]** Given the customer dismisses the sheet without rating, when they reopen the app, then the rating prompt does not reappear for that order.

4. **[Driver average update]** Given a rating is submitted, when persistence succeeds, then the driver's rolling average rating and rated delivery count update.

5. **[Optional review boundary]** Given the PRD allows optional text review, when this story is implemented, then the core path remains one-tap; any text input must be optional and secondary.

## Tasks / Subtasks

- [x] Task 1 - Shared rating types (AC: 1, 2, 4, 5)
  - [x] Add `OrderRatingRequest`, `OrderRatingResponse`, `EmojiRatingValue`, and optional review field types.
  - [x] Map emoji options to numeric values 1-5 consistently in shared types.

- [x] Task 2 - Backend rating endpoint (AC: 2, 4)
  - [x] Add `POST /api/v1/orders/:id/rate` protected by `CustomerGuard`.
  - [x] Validate order ownership, `delivered` status, and one rating per order.
  - [x] Persist rating and optional review.
  - [x] Update driver rolling metrics used by Stories 6.6 and 6.7.

- [x] Task 3 - Rating prompt state (AC: 1, 3)
  - [x] Track pending/dismissed/submitted prompt state locally and/or server-side.
  - [x] Ensure dismissed prompts do not reappear for the same order.
  - [x] Avoid showing the prompt while checkout or active order screens are mid-action.

- [x] Task 4 - Customer EmojiRatingWidget UI (AC: 1, 2, 5)
  - [x] Create or reuse `EmojiRatingWidget` under `apps/customer/components/` or `packages/ui/src/components/`.
  - [x] Use Arabic labels, large tap targets, haptics if available, and reduced-motion fallback.
  - [x] Add optional text review behind a secondary affordance only if product scope requires it.

- [x] Task 5 - Tests (AC: 1-5)
  - [x] Add backend tests for ownership, delivered-only validation, duplicate rating rejection, and driver average update.
  - [x] Add customer tests for automatic prompt, one-tap submit, dismiss persistence, and optional review boundary.

## Dev Notes

### Architecture Guardrails

- Ratings feed driver tier calculations; store them server-side with immutable order association.
- Do not make free-text review required.
- Avoid client-side recalculation of driver averages as source of truth.

### Existing Codebase Context

- Order delivered status comes from Story 6.3.
- Driver tier stories 6.6 and 6.7 depend on rating metrics from this story.
- Customer components already include shared UX pieces like `DelightMoment`, `EmptyStateScreen`, and `OrderStatusTracker`.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 7.2]
- [Source: _bmad-output/planning-artifacts/ux-design-specification.md#EmojiRatingWidget]
- [Source: _bmad-output/planning-artifacts/architecture.md#Order Lifecycle]

## Dev Agent Record

### Agent Model Used

GitHub Copilot (Claude Sonnet 4.6)

### Debug Log References

### Completion Notes List

- `OrderRating` Prisma model added with `@unique` on `orderId` (one rating per order enforced at DB level).
- `ratedDeliveryCount` column added to `Driver` for incremental rolling-average calculation.
- Rolling average recomputed inside `$transaction` atomically; `DriverTierService.evaluateTier()` called asynchronously post-commit (failure does not fail the rating).
- `EmojiRatingWidget` uses Modal + Pressable overlay; expo-haptics is optional (try/catch require).
- `useRatingPromptStore` (Zustand + AsyncStorage) tracks pending/dismissed/submitted per orderId.
- `rateOrder` API client function added to `@hamama/api-client`.

### File List

- `packages/shared-types/src/rating.types.ts` — new
- `packages/shared-types/src/index.ts` — updated (export rating types)
- `backend/api/prisma/schema.prisma` — updated (OrderRating model, Driver.ratedDeliveryCount, Order.rating relation)
- `backend/api/src/modules/orders/dto/rate-order.dto.ts` — new
- `backend/api/src/modules/orders/orders.service.ts` — updated (rateOrder method, DriverTierService injection)
- `backend/api/src/modules/orders/orders.controller.ts` — updated (POST /orders/:orderId/rate)
- `backend/api/src/modules/orders/orders.module.ts` — updated (imports DriverModule)
- `backend/api/src/modules/orders/__tests__/rate-order.service.spec.ts` — new
- `apps/customer/stores/rating-prompt.store.ts` — new
- `apps/customer/components/EmojiRatingWidget.tsx` — new
- `apps/customer/components/__tests__/EmojiRatingWidget.test.tsx` — new
- `packages/api-client/src/index.ts` — updated (rateOrder function)
