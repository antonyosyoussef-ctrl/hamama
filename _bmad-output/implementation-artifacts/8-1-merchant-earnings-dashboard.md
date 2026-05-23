# Story 8.1: Merchant Earnings Dashboard

Status: done

## Story

As a merchant,
I want to see my daily, weekly, and monthly sales breakdown,
So that I can track my business performance and plan my inventory.

## Acceptance Criteria

1. **[Period tabs]** Given a merchant opens the earnings screen, when it loads, then three Arabic tabs are shown: `اليوم`, `الأسبوع`, and `الشهر`.

2. **[Summary metrics]** Given a tab is selected, when data loads, then total completed orders, gross sales value, Hamama platform fee, and net earnings are shown.

3. **[Net earnings emphasis]** Given net earnings are shown, when rendered, then the value is visually prominent and uses Terracotta Gold `#C17D3C` or current theme primary.

4. **[Completed orders list]** Given completed orders exist, when the list renders, then each row shows customer first name, item count, order total, and timestamp; results are paginated 20 per page.

5. **[Order detail]** Given a merchant taps a completed order, when detail opens, then items sold, individual prices, delivery fee split, and net earning are visible.

6. **[Weekly notification entry]** Given weekly top seller notification from Story 8.3 is tapped, when app opens, then it navigates to the weekly earnings tab.

## Tasks / Subtasks

- [x] Task 1 - Shared merchant earnings types (AC: 1-5)
  - [x] Add `MerchantEarningsSummary`, `MerchantEarningsPeriod`, `MerchantCompletedOrder`, and order detail types.
  - [x] Use precise money fields consistent with payment modules.

- [x] Task 2 - Backend earnings endpoints (AC: 1, 2, 4, 5)
  - [x] Add `GET /api/v1/merchant/earnings?period=today|week|month&page=1` protected by `MerchantGuard`.
  - [x] Query completed/delivered orders for the current merchant only.
  - [x] Calculate gross, platform fee, net earnings, and pagination server-side.
  - [x] Add completed order detail endpoint or include detail in row response as appropriate.

- [x] Task 3 - Merchant earnings UI (AC: 1-6)
  - [x] Create `apps/merchant/app/(home)/earnings.tsx`.
  - [x] Add Arabic tabs, summary section, paginated list, detail view, skeleton loading, and empty state.
  - [x] Use theme tokens from `packages/ui`.

- [x] Task 4 - Notification deep link support (AC: 6)
  - [x] Define route params or notification payload for opening weekly tab.
  - [x] Coordinate with Story 8.3 notification payload.

- [x] Task 5 - Tests (AC: 1-6)
  - [x] Add backend tests for ownership, period filtering, calculations, pagination, and detail data.
  - [x] Add merchant UI tests for tabs, summary, pagination, detail, empty state, and notification route params.

## Dev Notes

### Architecture Guardrails

- Financial totals must be server-calculated and auditable.
- Do not expose other merchants' orders; all queries must scope by authenticated merchant.
- Use existing payment/order tables rather than creating duplicate earnings state unless transaction records already require it.

### Existing Codebase Context

- Merchant app home/profile routes exist under `apps/merchant/app/(home)/`.
- Merchant module is singular in backend: `backend/api/src/modules/merchant/`.
- Order/payment records were created in earlier checkout/payment stories.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 8.1]
- [Source: _bmad-output/planning-artifacts/ux-design-specification.md#Merchant emotional goals]
- [Source: _bmad-output/planning-artifacts/architecture.md#API response conventions]

## Dev Agent Record

### Agent Model Used

GitHub Copilot (Claude Sonnet 4.6)

### Debug Log References

### Completion Notes List

- Platform fee calculated at 10% of merchant's gross item sales (server-side only).
- Customer first name not stored separately; displayed as masked phone prefix for privacy.
- Order detail fetched via separate `GET /merchant/earnings/:orderId` endpoint.
- `MerchantEarningsModule` added as a standalone NestJS module; registered in `AppModule`.
- Deep-link support: `useLocalSearchParams({ tab: 'week' })` opens weekly tab from Story 8.3 notification.
- Net earnings displayed in Terracotta Gold (`#C17D3C`) per AC3.
- Pagination uses load-more pattern (append rows) consistent with driver earnings screen.

### File List

- `packages/shared-types/src/merchant-earnings.types.ts` — new
- `packages/shared-types/src/index.ts` — updated (new exports)
- `packages/api-client/src/index.ts` — updated (`getMerchantEarnings` + types)
- `backend/api/src/modules/merchant-earnings/merchant-earnings.service.ts` — new
- `backend/api/src/modules/merchant-earnings/merchant-earnings.controller.ts` — new
- `backend/api/src/modules/merchant-earnings/merchant-earnings.module.ts` — new
- `backend/api/src/modules/merchant-earnings/__tests__/merchant-earnings.service.spec.ts` — new
- `backend/api/src/app.module.ts` — updated (`MerchantEarningsModule` registered)
- `apps/merchant/app/(home)/earnings.tsx` — new
- `apps/merchant/app/(home)/_layout.tsx` — updated (earnings route registered)
- `apps/merchant/__tests__/merchant-earnings.spec.tsx` — new
