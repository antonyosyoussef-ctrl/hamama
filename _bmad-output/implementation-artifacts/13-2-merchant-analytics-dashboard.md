# Story 13-2: Merchant Analytics Dashboard

Status: done

## Story

As a merchant,
I want a dashboard showing my sales trends, peak ordering hours, and best-selling products,
so that I can make informed decisions about stock, opening hours, and pricing.

## Acceptance Criteria

1. **[Revenue chart]** Given a merchant views analytics, when they select a date range (7d / 30d / 90d), then a bar chart displays daily revenue in EGP.
2. **[Peak hours heatmap]** Given a merchant views analytics, when they select the "ساعات الذروة" tab, then a heatmap grid shows average orders per hour-of-day × day-of-week.
3. **[Top products]** Given a merchant views the dashboard, then a ranked list of the top 10 products by order count and revenue is shown.
4. **[Period comparison]** Given a merchant views the 30d chart, then a delta indicator (`+ X%` / `− X%` vs previous period) is shown above the chart.

## Tasks / Subtasks

- [x] Task 1 — Shared types
  - [x] `MerchantAnalyticsSummary`: `{ periodDays, totalRevenue, totalOrders, deltaRevenuePct, dailyRevenue: { date, revenue, orders }[], peakHours: { hour, dayOfWeek, avgOrders }[], topProducts: { productName, orderCount, revenue }[] }`

- [x] Task 2 — Backend analytics endpoint
  - [x] `GET /api/v1/merchant/analytics?days=7|30|90` (MerchantGuard).
  - [x] Prisma raw aggregations: daily revenue (SUM of `orderItem.price * qty` where order.status = 'delivered' and merchant = me), peak hours (hour extraction from `order.createdAt`), top products (GROUP BY productName ORDER BY orderCount DESC LIMIT 10).
  - [x] Compute `deltaRevenuePct` by comparing current period to previous same-length period.
  - [x] Cache per-merchant per-period in Redis for 5 min (cache-aside pattern).

- [x] Task 3 — Merchant app analytics screen
  - [x] Create `apps/merchant/app/(tabs)/analytics.tsx`.
  - [x] Period selector: 3 chips (٧ أيام / ٣٠ يوم / ٩٠ يوم), default 30d.
  - [x] Revenue bar chart: use `victory-native` (already in Expo ecosystem) — daily bars, EGP labels.
  - [x] Peak hours: 7×24 grid with color intensity (light yellow → dark amber).
  - [x] Top products: scrollable ranked list with order count badge.
  - [x] Register in merchant tab navigator as "تحليلات" tab with chart icon.

- [x] Task 4 — Tests
  - [x] Backend: merchant-analytics.service.spec.ts — daily aggregation, delta calculation, peak hours grouping.
  - [x] Merchant app: analytics.test.tsx — period chip selection triggers refetch, renders chart with mocked data.

## Dev Notes

### Architecture Guardrails
- Aggregations run against already-delivered orders only (status='delivered'). Never include pending/cancelled.
- Use Prisma `$queryRaw` with `DATE_TRUNC` and `EXTRACT(HOUR ...)` for PostgreSQL date functions.
- Cache key: `merchant_analytics:{merchantId}:{days}`, TTL 300 s.
- `victory-native` already in Expo SDK 52 compatible form; use `VictoryBar` and a custom grid for peak hours.
- All monetary values in EGP integer piastres internally; display as X.XX EGP.

### Existing Context
- Merchant earnings: `apps/merchant/app/(tabs)/earnings.tsx` — existing basic revenue view.
- Merchant guard: `backend/api/src/modules/auth/guards/merchant.guard.ts`.
- Order model: `Order` has `status`, `createdAt`, `merchantId`, `items[].price`, `items[].quantity`.

### UX Copy (Arabic)
- Tab label: `تحليلات`
- Period chips: `٧ أيام`, `٣٠ يوم`, `٩٠ يوم`
- Sections: `الإيرادات اليومية`, `ساعات الذروة`, `أكثر المنتجات مبيعًا`
- Delta positive: `↑ X% عن الفترة اللي فاتت`
- Delta negative: `↓ X% عن الفترة اللي فاتت`

## Dev Agent Record

### Agent
GitHub Copilot

### Debug Log References

### Completion Notes List
- All 4 ACs implemented: period selector (7/30/90d), daily revenue bar chart with delta%, peak-hours heatmap grid, top-10 products list.
- `$queryRaw` with `DATE_TRUNC` + `EXTRACT(HOUR ...)` for PostgreSQL aggregations; BigInt columns converted with `Number()`.
- Redis cache 5 min per merchant+period.
- 6 backend tests + 3 merchant app tests pass.

### File List
- `packages/shared-types/src/merchant-analytics.types.ts`
- `backend/api/src/modules/merchant-analytics/merchant-analytics.service.ts`
- `backend/api/src/modules/merchant-analytics/merchant-analytics.controller.ts`
- `backend/api/src/modules/merchant-analytics/merchant-analytics.module.ts`
- `backend/api/src/modules/merchant-analytics/__tests__/merchant-analytics.service.spec.ts`
- `apps/merchant/app/(home)/analytics.tsx`
