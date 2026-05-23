# Story 15-6: Launch Readiness Checklist & Zone Density Dashboard

Status: ready-for-dev

## Story

As an admin preparing to open a new neighborhood to customers,
I want a launch readiness dashboard that validates the minimum go-to-market prerequisites for each zone,
So that we never open a neighborhood to customers before it has enough merchants, drivers, products, and operational readiness — reducing cold-start failure risk.

## Acceptance Criteria

1. **[Zone readiness score]** Given an admin opens the Launch Readiness page, then each neighborhood is displayed with a readiness score (0–100%) calculated from: active merchants ≥ 5 (20pts), active drivers ≥ 3 (20pts), products in zone ≥ 50 (20pts), at least 3 product categories covered (20pts), failed delivery policy published (20pts).

2. **[Ready to launch gate]** Given a neighborhood reaches 100% readiness score, then a "🚀 أطلق الحي" button becomes enabled; tapping it sets the neighborhood `status = 'active'` (from `'pre-launch'`) and sends a push notification blast to all customers on the zone waitlist (Epic 12-8 waitlist).

3. **[Not-ready visual indicators]** Given a neighborhood has unmet criteria, then each missing criterion shows a red indicator with the current count and the required minimum — e.g., "السائقون: 1 من 3 مطلوب 🔴".

4. **[Failed delivery policy prerequisite]** Given the failed delivery policy has not been published (Story 15-7), then the "أطلق الحي" button is disabled with tooltip: "يجب نشر سياسة الفشل في التوصيل أولاً".

5. **[Pre-launch neighborhood visibility]** Given a neighborhood is in `pre-launch` status, then it is invisible to customers in `GET /api/v1/neighborhoods` — customers cannot order from it; only admin and field agents see it.

6. **[Launch history log]** Given a neighborhood is launched, then a `NeighborhoodLaunchLog` record is created: `{ neighborhoodId, launchedBy (adminUserId), launchedAt, merchantCount, driverCount, productCount, waitlistNotified }`.

7. **[Field agent assignment check]** Given a neighborhood is being prepared for launch, then the Launch Readiness page shows whether at least 1 field agent is assigned to the zone (from Story 9-6); if not, a warning: "لم يُعيَّن مندوب ميداني بعد ⚠️" (non-blocking — does not prevent launch).

8. **[Go/No-go summary email]** Given an admin clicks "طلب مراجعة الإطلاق", then a summary email is sent to all admin users listing: zone name, readiness %, per-criterion breakdown, waitlist size, and a direct link to the admin launch page.

## Tasks / Subtasks

- [ ] Task 1 — Prisma schema
  - [ ] Add `status` field to `Neighborhood` model: `String @default('pre-launch')` — values: `'pre-launch' | 'active' | 'suspended'`
  - [ ] Add `NeighborhoodLaunchLog` model: `{ id, neighborhoodId (FK), launchedBy (FK → User), launchedAt (DateTime @default(now())), merchantCount Int, driverCount Int, productCount Int, waitlistNotified Int }`
  - [ ] Run `pnpm prisma migrate dev --name add-neighborhood-launch-status`
  - [ ] Backfill existing `Neighborhood` rows: set `status = 'active'` (they are already launched)

- [ ] Task 2 — Backend: LaunchReadinessService
  - [ ] Create `backend/api/src/modules/cities/launch-readiness.service.ts` (or add to existing `CitiesModule` from Story 12-8)
  - [ ] `getReadinessReport(neighborhoodId)` — returns `{ score: number, criteria: ReadinessCriterion[], canLaunch: boolean }`
  - [ ] `ReadinessCriterion: { key: string, label: string, required: number, actual: number, passed: boolean, points: number }`
  - [ ] `launchNeighborhood(neighborhoodId, adminUserId)` — validates 100% score, sets status, creates launch log, enqueues waitlist notification blast
  - [ ] `GET /api/v1/admin/launch-readiness` — list all pre-launch neighborhoods with readiness reports
  - [ ] `GET /api/v1/admin/launch-readiness/:neighborhoodId` — single zone readiness detail
  - [ ] `POST /api/v1/admin/launch-readiness/:neighborhoodId/launch` (AdminGuard) — triggers launch

- [ ] Task 3 — Neighborhood visibility filter
  - [ ] Update `GET /api/v1/neighborhoods` (public) to filter out `status != 'active'` neighborhoods
  - [ ] Update `assertNeighborhoodLaunched` guard in `OrdersService` (Story 12-8) to use the same `status` field

- [ ] Task 4 — Waitlist notification blast
  - [ ] Add `NotificationsService.blastWaitlist(neighborhoodId)` — queries all `WaitlistSignup` records for this zone, sends push notification via FCM: "حيك متاح الآن! اطلب من حمامة 🎉"
  - [ ] Run as BullMQ job (don't block the launch HTTP response)
  - [ ] Record `waitlistNotified` count in `NeighborhoodLaunchLog`

- [ ] Task 5 — Go/No-Go summary email
  - [ ] Add `POST /api/v1/admin/launch-readiness/:neighborhoodId/request-review` (AdminGuard)
  - [ ] Use Nodemailer (or existing email provider) to send summary to all admin users
  - [ ] Email template (Arabic): zone name, readiness breakdown table, waitlist count, launch page deep-link
  - [ ] Add `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` to `.env.example` (reuse if already configured)

- [ ] Task 6 — Admin UI: Launch Readiness Dashboard page
  - [ ] Create `apps/admin/app/launch-readiness/page.tsx` (Next.js 15 server component)
  - [ ] List of pre-launch neighborhoods, each with:
    - Readiness score ring (CSS circle)
    - Per-criterion checklist with red/green icons
    - Merchant count, driver count, product count, category coverage, policy status
    - "🚀 أطلق الحي" button (disabled until 100%)
    - "طلب مراجعة الإطلاق" secondary button
  - [ ] Add "Launch Readiness" nav link to admin sidebar

- [ ] Task 7 — Tests
  - [ ] `launch-readiness.service.spec.ts` — score 0 when empty zone; score 100 when all criteria met; `launchNeighborhood` fails if score < 100; sets status to `active`; creates launch log; enqueues waitlist blast
  - [ ] `neighborhoods.service.spec.ts` — public `getNeighborhoods` excludes `pre-launch` status
  - [ ] `launch-readiness.controller.spec.ts` — `POST /launch` returns 400 if score < 100; returns 200 with log on success

## Dev Notes

### Architecture Guardrails
- **Neighborhood status backfill**: All existing `Neighborhood` rows must be set to `active` in the migration or a seed script — they were created before this status field existed and are already live.
- **`assertNeighborhoodLaunched` guard** (from Story 12-8) uses `city.status`. Now that `Neighborhood` has its own `status`, update the guard to check `neighborhood.status === 'active'` directly — this is more granular and correct.
- **Readiness score is advisory**: The score prevents accidental launch of empty zones. An admin with sufficient context can still force-launch by bypassing the gate via a `?force=true` query param (admin-only, logged in audit trail) for edge cases.
- **Category coverage**: Check that at least 3 of the 5 categories (Grocery, Pharmacy, Produce, Dairy, Meals) have ≥ 1 active product in the zone.
- **Failed delivery policy linkage** (Story 15-7): The readiness check queries `PolicyContent` table for a published `failed_delivery_policy` entry. If Story 15-7 hasn't run yet, this check always returns false — implement with a graceful fallback.

### PRD Reference
- PRD `goToMarketPrerequisites`: Minimum 3 launch categories, 5-8 merchants per zone, field agent team, driver pool with verified instant cashout, published failed delivery policy.
- PRD `riskRegister`: Cold start risk — mitigation is minimum viable density metrics.

### Existing Codebase Context
- CitiesModule / Neighborhood: `backend/api/src/modules/cities/` (Story 12-8)
- WaitlistSignup model: `backend/api/src/modules/cities/` (Story 12-8)
- NotificationsService: `backend/api/src/modules/notifications/` (Story 4-5)
- Admin sidebar: `apps/admin/` (Stories 9-1 through 9-6)
- FieldAgent zone assignment: `backend/api/src/modules/field-agents/` (Story 9-6)

## Dev Agent Record

### Agent Model Used
_to be filled_

### Debug Log References
_to be filled_
