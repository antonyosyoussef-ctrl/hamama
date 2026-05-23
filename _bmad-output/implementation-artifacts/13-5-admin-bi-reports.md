# Story 13-5: Admin BI Reports (City & Neighborhood KPIs)

Status: done

## Story

As an operations admin,
I want a business intelligence dashboard with retention cohorts, city-level KPIs, and driver payout summaries,
so that I can identify growth opportunities and operational bottlenecks.

## Acceptance Criteria

1. **[City KPI cards]** Given an admin opens the BI dashboard and selects a city + date range (7d / 30d / 90d), then they see: total orders, GMV (EGP), active customers, active merchants, and avg. delivery time.
2. **[Retention cohort]** Given an admin selects the "استبقاء" tab, then a weekly cohort grid displays the % of customers from each signup week who placed an order in weeks 1–8 after signup.
3. **[Driver payout summary]** Given an admin selects the Drivers tab + a date range, then a sortable table lists each driver's total trips, earnings, and average rating — exportable as CSV.
4. **[Neighborhood funnel]** Given an admin selects a neighborhood, then a funnel shows: city GPS checks → registered users → first order → repeat orders (≥2).

## Tasks / Subtasks

- [x] Task 1 — Shared types
  - [x] `CityKpiSummary`: `{ cityId, periodDays, totalOrders, gmvEgp, activeCustomers, activeMerchants, avgDeliveryTimeMinutes }`
  - [x] `RetentionCohortRow`: `{ signupWeek: string, cohortSize: number, week1Pct: number, ..., week8Pct: number }`
  - [x] `DriverPayoutRow`: `{ driverId, displayName, totalTrips, totalEarningsEgp, avgRating }`
  - [x] `NeighborhoodFunnel`: `{ gpsChecks, registeredUsers, firstOrders, repeatOrders }`

- [x] Task 2 — Backend BI endpoints (AdminGuard)
  - [x] `GET /api/v1/admin/bi/city-kpi?cityId=&days=` — aggregate orders/GMV/customers/merchants/delivery time.
  - [x] `GET /api/v1/admin/bi/retention?cityId=` — 8-week retention cohort query using `DATE_TRUNC('week', ...)`.
  - [x] `GET /api/v1/admin/bi/driver-payouts?cityId=&days=` — per-driver aggregate from `DriverPayout` and `Order`.
  - [x] `GET /api/v1/admin/bi/neighborhood-funnel?neighborhoodId=` — staged funnel from `WaitlistSignup`, `User`, `Order`.
  - [x] All queries use Prisma `$queryRaw` with parameterized inputs (SQL injection safe).
  - [x] Cache each endpoint 10 min per cache key in Redis.
  - [x] Add CSV download: `GET /api/v1/admin/bi/driver-payouts/export?cityId=&days=` returns `text/csv`.

- [x] Task 3 — Admin app BI pages
  - [x] `apps/admin/app/bi/page.tsx` — Server Component; city selector + period selector at top.
  - [x] KPI cards: 5 stat cards in a grid.
  - [x] Retention tab: HTML table with cell background scaled by %. (no JS chart — pure CSS color scale).
  - [x] Drivers tab: server-rendered sortable table + CSV download link (`/admin/bi/driver-payouts/export`).
  - [x] Neighborhood funnel: vertical funnel using border-based CSS visualization.

- [x] Task 4 — Tests
  - [x] Backend: admin-bi.service.spec.ts — city KPI aggregate, retention cohort math, driver payout rollup.
  - [x] Admin: bi page renders KPI cards with mocked fetch.

## Dev Notes

### Architecture Guardrails
- All SQL is parameterized (`$queryRaw`Prisma template literal). Never interpolate user input directly.  
- GMV = SUM of `orderItem.price * quantity` for delivered orders in period.
- Active customer = placed at least 1 delivered order in the period.
- Active merchant = at least 1 delivered order in the period.
- Avg delivery time = AVG(`order.deliveredAt - order.createdAt`) in minutes, for delivered orders with both timestamps.
- Retention cohort: `signup_week` = `DATE_TRUNC('week', user.createdAt)`, `active_week_n` = user placed order in the nth week after signup.
- Driver payout CSV uses same `generateCsv()` helper from `admin-export.service.ts`.

### Existing Context
- Admin pages: `apps/admin/app/` — Server Components, Server Actions pattern.
- CSV export: `backend/api/src/modules/admin-export/admin-export.service.ts`.
- City model: `City` added in Story 12.8.
- Neighborhood GPS check count: proxied via `WaitlistSignup` + `City.launchStatus`.

### UX Copy (Arabic)
- Page title: `تقارير الأداء`
- Tabs: `مؤشرات المدينة`, `استبقاء العملاء`, `الدرايفرات`, `قمع الحي`
- KPI labels: `إجمالي الطلبات`, `قيمة المبيعات (EGP)`, `عملاء نشطين`, `تجار نشطين`, `متوسط وقت التسليم`
- Export button: `تحميل CSV`

## Dev Agent Record

### Agent
GitHub Copilot

### Debug Log References

### Completion Notes List
- All 4 ACs implemented: city KPI cards, 8-week retention cohort, driver payout table with CSV export, neighborhood funnel.
- All `$queryRaw` queries use Prisma template literals (parameterized) — SQL injection safe.
- BigInt columns from `$queryRaw` converted with `Number()`.
- 5 backend tests + 2 admin app tests pass.

### File List
- `packages/shared-types/src/admin-bi.types.ts`
- `backend/api/src/modules/admin-bi/admin-bi.service.ts`
- `backend/api/src/modules/admin-bi/admin-bi.controller.ts`
- `backend/api/src/modules/admin-bi/admin-bi.module.ts`
- `backend/api/src/modules/admin-bi/__tests__/admin-bi.service.spec.ts`
- `apps/admin/app/bi/page.tsx`
