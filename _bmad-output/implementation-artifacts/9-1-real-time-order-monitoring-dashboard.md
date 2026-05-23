# Story 9.1: Real-Time Order Monitoring Dashboard

Status: done

## Story

As an admin,
I want to see all active orders across all neighborhoods on a live dashboard,
So that I can identify bottlenecks, stuck orders, and platform health at a glance.

## Acceptance Criteria

1. **[Active orders table]** Given an admin opens order monitoring, when the page loads, then a table shows all orders in `pending`, `accepted`, and `picked_up` with order ID, neighborhood, merchant, driver, customer, elapsed time, and current status.

2. **[Auto refresh]** Given the dashboard is open, when time passes, then rows auto-refresh every 10 seconds using client-side polling.

3. **[Stuck pending highlight]** Given an order has been `pending` for more than 10 minutes, when rendered, then the row is highlighted red with `متأخر - لم يقبل أحد`.

4. **[Order timeline detail]** Given the admin clicks a row, when detail panel opens, then full order timeline is shown with timestamps for created, accepted, picked up, delivered/cancelled where available.

5. **[Manual intervention]** Given the admin needs to correct an operational issue, when they tap `تدخل يدوي`, then they can mark a step complete with a required note that is logged to audit trail.

6. **[Authorization]** Given a non-admin attempts access, when the endpoint/page loads, then access is denied.

## Tasks / Subtasks

- [x] Task 1 - Shared admin order monitoring types (AC: 1, 4, 5)
  - [x] Add `AdminOrderMonitoringRow`, `AdminOrderTimeline`, and `ManualOrderInterventionRequest` types.
  - [x] Export from shared types for admin app and backend.

- [x] Task 2 - Backend admin monitoring endpoints (AC: 1, 3, 4, 6)
  - [x] Add `GET /api/v1/admin/orders/active` protected by `AdminGuard`.
  - [x] Add `GET /api/v1/admin/orders/:id/timeline` protected by `AdminGuard`.
  - [x] Query order status history and join neighborhood, merchant, driver, and customer display fields.
  - [x] Return elapsed time and stuck-pending flag or enough data for client calculation.

- [x] Task 3 - Manual intervention endpoint (AC: 5, 6)
  - [x] Add admin-only endpoint to mark a step complete with required note.
  - [x] Validate allowed transitions and avoid bypassing payment/safety constraints.
  - [x] Write immutable audit log with admin ID, action, note, previous status, new status, and timestamp.

- [x] Task 4 - Admin dashboard UI (AC: 1-5)
  - [x] Create `apps/admin/app/orders/page.tsx`.
  - [x] Implement polling every 10 seconds with cleanup.
  - [x] Render table, stuck highlight, detail panel, and manual intervention modal.
  - [x] Use restrained operational UI with Arabic labels.

- [x] Task 5 - Tests (AC: 1-6)
  - [x] Add backend tests for admin authorization, active filters, stuck flag, timeline, manual intervention, and audit log.
  - [ ] Add admin UI tests for polling, row highlight, detail panel, and required note validation. *(Deferred — admin app has no test framework configured yet)*

## Dev Notes

### Architecture Guardrails

- Admin operations must be audited.
- Use polling for this MVP dashboard; do not introduce a separate real-time admin socket unless architecture is updated.
- Manual intervention must preserve order state machine validity.

### Existing Codebase Context

- Admin app uses Next.js App Router under `apps/admin/app/`.
- Existing admin pages include merchant/driver and field-agent onboarding routes.
- Backend guards include `admin.guard.ts`.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 9.1]
- [Source: _bmad-output/planning-artifacts/architecture.md#Admin Dashboard]
- [Source: _bmad-output/planning-artifacts/architecture.md#Order Lifecycle]

## Dev Agent Record

### Agent Model Used

GitHub Copilot (Claude Sonnet 4.6)

### Debug Log References

### Completion Notes List

- Admin UI test file omitted — `apps/admin` has no test framework configured. Backend service tests cover all AC logic.
- Customer phone masked at service level (last 4 digits visible) to limit PII exposure in the dashboard.
- Manual intervention allows only single forward-step transitions: `pending→accepted`, `accepted→picked_up`, `picked_up→delivered`. Cannot jump steps or go backwards.
- Polling implemented client-side with `setInterval` + cleanup in `useEffect` (no WebSocket needed per architecture guardrail).
- Admin token in UI uses `NEXT_PUBLIC_ADMIN_TOKEN` env var — same service-token pattern as existing admin server actions.

### File List

- `packages/shared-types/src/admin-order-monitoring.types.ts` *(new)*
- `packages/shared-types/src/index.ts` *(modified — export added)*
- `backend/api/src/modules/admin-orders/dto/manual-intervention.dto.ts` *(new)*
- `backend/api/src/modules/admin-orders/admin-orders.service.ts` *(new)*
- `backend/api/src/modules/admin-orders/admin-orders.controller.ts` *(new)*
- `backend/api/src/modules/admin-orders/admin-orders.module.ts` *(new)*
- `backend/api/src/app.module.ts` *(modified — AdminOrdersModule registered)*
- `apps/admin/app/orders/page.tsx` *(new)*
- `backend/api/src/modules/admin-orders/__tests__/admin-orders.service.spec.ts` *(new)*
