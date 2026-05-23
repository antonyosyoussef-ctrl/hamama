# Story 5.4: Offline Order Queue with Auto-Sync

Status: done

## Story

As a merchant,
I want incoming orders and acceptance actions to be queued locally on my device when I lose internet connectivity,
So that I never miss an order due to poor mobile signal.

## Acceptance Criteria

1. **[Offline queue persistence]** Given the merchant device loses connectivity, when order data or merchant acceptance actions need to be retained, then they are stored in a durable local SQLite queue with `orderId`, action type, payload, queued timestamp, retry count, and last error.

2. **[Offline banner]** Given the merchant app is offline, when the home/orders screen renders, then `OfflineStateBanner` appears with Arabic text `أنت offline - الأوردرات بتتحفظ محلياً` and the current queue count.

3. **[Offline accept action]** Given the merchant accepts an order while offline, when they tap `قبول`, then the action is queued locally, the UI shows a pending-sync state, and no Socket.IO mutation is attempted.

4. **[REST sync on reconnect]** Given connectivity is restored, when the sync worker runs, then queued acceptances sync via REST `POST /api/v1/orders/:id/accept` and never via Socket.IO.

5. **[Conflict and expiry policy]** Given the backend state changed while offline, when sync runs, then last-state-wins conflict resolution is applied, orders older than 2 hours are discarded, and a Sentry event records discarded/failed items.

6. **[Sync completion UI]** Given reconnection sync completes, when all eligible queued actions are processed, then `OfflineStateBanner` briefly shows `تمت المزامنة` and the server order lists refresh.

7. **[Data durability]** Given offline duration is up to 2 hours, when the app restarts before reconnecting, then queued actions survive restart and sync later.

## Tasks / Subtasks

- [ ] Task 1 - Resolve SQLite implementation choice (AC: 1, 7)
  - [ ] Verify current app stack and installed dependencies in `apps/merchant/package.json`.
  - [ ] Use the existing React Native/Expo-compatible SQLite package already present in the repo where possible.
  - [ ] Document any unresolved conflict: epics mention `sqflite` while the architecture and codebase are React Native/Expo and reference `expo-sqlite`.

- [ ] Task 2 - Offline queue storage layer (AC: 1, 5, 7)
  - [ ] Create `apps/merchant/lib/offline-order-queue.ts` or `apps/merchant/hooks/use-offline-queue.ts`.
  - [ ] Define queue schema: `id`, `orderId`, `action`, `payloadJson`, `queuedAt`, `retryCount`, `lastError`, `status`.
  - [ ] Add helpers to enqueue, list pending, mark synced, mark failed, and discard expired entries.

- [ ] Task 3 - Connectivity detection and banner (AC: 2, 6)
  - [ ] Add connectivity listener in merchant app home/orders layout.
  - [ ] Create or reuse `OfflineStateBanner` with Arabic copy, queue count, reconnecting state, and synced state.
  - [ ] Ensure banner does not obscure tabs or primary order actions.

- [ ] Task 4 - Offline accept integration (AC: 3, 4)
  - [ ] Update Story 5.2/5.3 accept flow to enqueue when offline.
  - [ ] Prevent duplicate queued accept actions for the same `orderId`.
  - [ ] Make pending-sync cards visually distinct but still simple for low digital-literacy merchants.

- [ ] Task 5 - Sync worker and conflict handling (AC: 4, 5, 6)
  - [ ] Run sync on reconnect and app foreground.
  - [ ] Call existing REST endpoints with merchant Firebase token.
  - [ ] Handle 400/403/404 conflicts deterministically and log discarded or impossible actions.
  - [ ] Refresh New/Ready order lists after sync.

- [ ] Task 6 - Tests (AC: 1-7)
  - [ ] Add unit tests for queue CRUD, duplicate prevention, expiry, and retry behavior.
  - [ ] Add component tests for `OfflineStateBanner` states.
  - [ ] Add integration tests proving sync uses REST and never Socket.IO for queued mutations.

## Dev Notes

### Architecture Guardrails

- Merchant offline sync must use REST on reconnect; Socket.IO is only for real-time event delivery.
- Conflict policy is last-state-wins per architecture notes.
- Queue age target is 2 hours from NFR-03.2, even where older architecture text says 30 minutes.

### Planning Conflict To Resolve

- The epics text for this story mentions `sqflite`, which is a Flutter package.
- The architecture and repository use React Native + Expo; architecture references `expo-sqlite` for local SQLite.
- Do not introduce Flutter-only dependencies into the Expo app. Use the repo-compatible SQLite package and record the decision in completion notes.

### Existing Codebase Context

- Merchant app: `hamama-monorepo/apps/merchant/`.
- Backend accept endpoint should come from Story 5.2 under `backend/api/src/modules/orders/` or merchant order module if introduced there.
- Sentry configuration was introduced in prior monitoring stories; reuse existing setup rather than adding a second telemetry client.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 5.4]
- [Source: _bmad-output/planning-artifacts/architecture.md#Decision 2: Real-time Communication]
- [Source: _bmad-output/planning-artifacts/ux-design-specification.md#OfflineStateBanner]

## Dev Agent Record

### Agent Model Used

GitHub Copilot (Claude Sonnet 4.6)

### Debug Log References

### Completion Notes List

- Used `expo-sqlite` (SDK 54 synchronous API) — NOT `sqflite` (Flutter-only). Architecture conflict resolved in favour of expo-sqlite as documented in Dev Notes.
- `@react-native-community/netinfo` added for connectivity detection; `expo-sqlite` added to `app.json` plugins.
- Sync worker in `use-offline-sync.ts` calls REST `acceptOrder()` exclusively on reconnect — no Socket.IO path exists for queued mutations.
- `_resetDbForTests()` exported from queue module to reset the SQLite singleton between test runs without needing jest module isolation.
- Conflict policy implemented: 400/403/404 → `markFailed` + Sentry log (last-state-wins). Transient errors → `markFailed` for retry next cycle.
- Orders older than 2 hours (`QUEUE_EXPIRY_MS = 7_200_000`) are discarded at sync start; discarded entries logged to Sentry.

### File List

- `apps/merchant/package.json` — added `expo-sqlite ~15.0.0`, `@react-native-community/netinfo ^11.4.0`
- `apps/merchant/app.json` — added `expo-sqlite` to plugins
- `apps/merchant/lib/offline-order-queue.ts` — **new** — SQLite queue storage layer
- `apps/merchant/lib/use-offline-sync.ts` — **new** — connectivity detection + sync worker hook
- `apps/merchant/components/OfflineStateBanner.tsx` — **new** — offline/syncing/synced banner
- `apps/merchant/components/OrderCard.tsx` — updated — offline accept queuing, `isOffline`/`pendingSync` props, pending-sync badge style
- `apps/merchant/app/(home)/orders/new-orders.tsx` — updated — `useOfflineSync`, `OfflineStateBanner`, offline props on `OrderCard`
- `apps/merchant/app/(home)/orders/ready-orders.tsx` — updated — `useOfflineSync`, `OfflineStateBanner`
- `apps/merchant/__tests__/offline-order-queue.spec.ts` — **new** — unit tests: CRUD, dedup, expiry, retry
- `apps/merchant/__tests__/OfflineStateBanner.spec.tsx` — **new** — component tests: all 4 states
- `apps/merchant/__tests__/use-offline-sync.spec.ts` — **new** — integration tests: REST-only sync, conflict handling, Sentry logging
