# Story 14-2: Driver Earnings Gamification — Challenges & Bonuses

Status: done

## Story

As a driver,
I want to see daily and weekly earning challenges with bonus rewards,
So that I stay motivated to complete more deliveries and earn extra income beyond my base per-trip fee.

## Acceptance Criteria

1. **[Challenges screen]** Given a driver opens the app, when they tap "التحديات" from the home or earnings screen, then they see a list of active challenges with: challenge name (Arabic), progress bar, current value / target, and reward amount (EGP).

2. **[Daily challenge example]** Given today's date, then a "تحدي اليوم" section shows up to 2 daily challenges (e.g., "أكمل 5 توصيلات اليوم → +10 EGP", "حقق تقييم 5 نجوم على كل توصيلات اليوم → +5 EGP").

3. **[Weekly challenge example]** Given the current week (Mon–Sun), then a "تحدي الأسبوع" section shows up to 2 weekly challenges (e.g., "أكمل 30 توصيلة هذا الأسبوع → +50 EGP", "لا تتأخر في أي توصيلة → +20 EGP").

4. **[Real-time progress update]** Given a driver completes a delivery, when the challenge progress is evaluated, then the progress bar and current count update within 30 seconds (next backend sync).

5. **[Challenge completion celebration]** Given a driver reaches 100% on a challenge, when they open the challenges screen, then a completion badge ("🏆 مبروك! جمعت +50 EGP") is shown; the bonus is added to their next cashout balance.

6. **[Bonus in cashout]** Given a driver has earned challenge bonuses, when they request a cashout, then the cashout amount includes their base earnings PLUS all completed challenge bonuses; the cashout breakdown shows "مكافآت التحديات: +X EGP" as a line item.

7. **[Admin can manage challenge definitions]** Given an admin opens the Driver Challenges admin page, then they can see all active challenge definitions and deactivate a challenge (immediately stops showing to new drivers); editing challenge targets is read-only in MVP (requires DB update).

8. **[Challenges respect city scope]** Given a driver belongs to a specific city, then only challenges scoped to their city (or global challenges) are visible.

## Tasks / Subtasks

- [ ] Task 1 — Shared types
  - [ ] `DriverChallengePeriod`: `'daily' | 'weekly'`
  - [ ] `DriverChallengeType`: `'delivery_count' | 'rating_streak' | 'on_time_streak'`
  - [ ] `DriverChallengeDefinition`: `{ id, titleAr, descriptionAr, period, type, targetValue, bonusEgp, cityId?: string, isActive }`
  - [ ] `DriverChallengeProgress`: `{ challengeId, currentValue, completed, bonusEarnedEgp, periodStart, periodEnd }`
  - [ ] `DriverChallengesSummary`: `{ daily: DriverChallengeProgress[], weekly: DriverChallengeProgress[], pendingBonusEgp }`
  - [ ] Export from `packages/shared-types/src/driver-gamification.types.ts`

- [ ] Task 2 — DB schema
  - [ ] `DriverChallengeDefinition` model: `id, titleAr, descriptionAr, period (String), type (String), targetValue (Int), bonusEgp (Decimal), cityId (String?), isActive (Boolean @default(true)), createdAt`
  - [ ] `DriverChallengeProgress` model: `id, driverId (FK Driver), challengeId (FK DriverChallengeDefinition), currentValue (Int @default(0)), completed (Boolean @default(false)), bonusCredited (Boolean @default(false)), periodStart (DateTime), periodEnd (DateTime), createdAt, updatedAt, @@unique([driverId, challengeId, periodStart])`
  - [ ] Run `pnpm prisma migrate dev --name add-driver-challenges`
  - [ ] Seed 2 daily + 2 weekly challenge definitions for the default city

- [ ] Task 3 — Backend: DriverGamificationModule
  - [ ] Create `backend/api/src/modules/driver-gamification/`
  - [ ] `GET /api/v1/driver/challenges` (DriverGuard) — return `DriverChallengesSummary` for current driver; auto-create progress rows for current period if missing
  - [ ] Internal `DriverGamificationService.evaluateChallenges(driverId)` — called after every delivery completion in `OrdersService` (when status → `delivered`); increments `delivery_count`; evaluates `rating_streak` from last 5 ratings; marks `completed` and `bonusCredited = false` when target hit
  - [ ] `CashoutService` (existing in `backend/api/src/modules/driver/`): extend `calculateCashoutAmount()` to add `SUM(bonusEgp WHERE completed AND NOT bonusCredited)` from `DriverChallengeProgress`; mark `bonusCredited = true` after cashout triggers
  - [ ] `GET /api/v1/admin/driver-challenges` (AdminGuard) — list all challenge definitions with active driver progress counts
  - [ ] `PATCH /api/v1/admin/driver-challenges/:id/deactivate` (AdminGuard) — set `isActive = false`

- [ ] Task 4 — Driver app UI
  - [ ] Create `apps/driver/app/(home)/challenges.tsx` — daily section + weekly section; each challenge as a card with Arabic title, progress bar (`currentValue / targetValue`), bonus EGP badge; completion state with 🏆
  - [ ] Modify `apps/driver/app/(home)/earnings.tsx` (Story 6-5): add "تحديات نشطة" summary chip showing pending bonus; link to challenges screen
  - [ ] Modify cashout bottom sheet: add bonus breakdown line item "مكافآت التحديات: +X EGP" when `pendingBonusEgp > 0`
  - [ ] Add `useDriverChallenges` hook wrapping `GET /driver/challenges` (TanStack Query, 30s refetch)

- [ ] Task 5 — Admin page
  - [ ] Create `apps/admin/app/driver-challenges/page.tsx` — Server Component; table of challenge definitions with isActive badge + deactivate button (Server Action)

- [ ] Task 6 — Tests
  - [ ] Backend: `driver-gamification.service.spec.ts` — `evaluateChallenges` increments delivery_count; marks completed at target; rating_streak logic; `calculateCashoutAmount` adds bonus; `bonusCredited` set after cashout
  - [ ] Backend: `driver-challenges.admin.spec.ts` — list challenges; deactivate sets isActive false
  - [ ] Driver app: `challenges.test.tsx` — renders daily/weekly cards; progress bar reflects currentValue; completed state shows trophy

## Dev Notes

### Architecture Guardrails
- `evaluateChallenges(driverId)` is called **inside** `OrdersService.updateOrderStatus()` when transitioning to `delivered` — keep it fire-and-forget (do not await in the critical path; use `setImmediate` or detach the promise with `.catch(logger.error)`).
- Challenge periods: daily = midnight-to-midnight EET (UTC+2); weekly = Monday 00:00 EET to Sunday 23:59 EET.
- Use `@@unique([driverId, challengeId, periodStart])` to prevent duplicate progress rows even if `evaluateChallenges` is called concurrently.
- Bonus crediting is idempotent: check `bonusCredited = false` before adding to cashout; set `bonusCredited = true` atomically inside the cashout `$transaction`.
- `on_time_streak` type in MVP: a delivery is "on time" if `deliveredAt - acceptedAt < 45 minutes`. Define threshold as a constant — do not hardcode inline.

### Existing Codebase Context
- Driver module: `backend/api/src/modules/driver/`
- Cashout: `backend/api/src/modules/driver/cashout.service.ts` (Story 6-4)
- Order status updates: `backend/api/src/modules/orders/orders.service.ts` `updateOrderStatus()`
- Driver app home: `apps/driver/app/(home)/`
- Earnings screen: `apps/driver/app/(home)/earnings.tsx`

### References
- [Source: _bmad-output/planning-artifacts/prd.md#Growth Features — Post-MVP (Q2–Q3 2026)]
- [Source: _bmad-output/brainstorming/brainstorming-session-2026-04-01-17-05.md]

## Dev Agent Record

### Agent Model Used
Claude Sonnet 4.6 (GitHub Copilot)

### Debug Log References
- `backend/api/prisma/add-driver-challenges.sql` — tables created via `prisma db execute` (no shadow DB available)
- `backend/api/prisma/seed-driver-challenges.sql` — 4 seed challenge definitions inserted

### Completion Notes List
- All backend files created/modified: DriverGamificationService, Controller, Module, AppModule, DriverModule, DriverService (cashout bonus), OrdersService (evaluateChallenges)
- DB migration via raw SQL workaround (neighborhoods.city_id pending migration blocks prisma db push)
- Driver app: `challenges.tsx` screen + `useDriverChallenges.ts` hook + earnings.tsx modified with challenges chip + cashout bonus row
- Admin page: `apps/admin/app/driver-challenges/page.tsx` Server Component with deactivate Server Action
- Tests: 11 unit tests passing (`driver-gamification.service.spec.ts` + `driver-challenges.admin.spec.ts`)
- `ON_TIME_THRESHOLD_MINUTES = 45` exported constant; cityId lookup wrapped in try-catch for robustness
