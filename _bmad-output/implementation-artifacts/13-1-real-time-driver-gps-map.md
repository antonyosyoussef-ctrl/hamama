# Story 13-1: Real-time Driver GPS Map

Status: done

## Story

As a customer who has placed an order,
I want to see my driver's live position on a map as they make their way to me,
so that I can plan ahead and know exactly when to come downstairs.

## Acceptance Criteria

1. **[Live map]** Given an order is in `picked_up` status, when the customer opens the tracking screen, then a full-screen map appears with the driver's current GPS position and the delivery address pin.
2. **[Position updates]** Given the map is open, when the driver moves, then the marker animates to the new position within 5 seconds.
3. **[ETA countdown]** Given the map is visible, when position data is received, then a live ETA (in minutes) is shown above the map, recalculated after each update.
4. **[Fallback]** Given GPS data is unavailable for >30 s, then the map hides the driver pin and shows a `جاري تحديد الموقع...` skeleton state.

## Tasks / Subtasks

- [x] Task 1 — Shared types
  - [x] Add `DriverLocationUpdate` type: `{ orderId, driverId, lat, lng, etaMinutes, updatedAt }` to `@hamama/shared-types`

- [x] Task 2 — Backend: driver location ingestion
  - [x] Create `backend/api/src/modules/driver-location/` module.
  - [x] `POST /api/v1/driver/location` (DriverGuard): accepts `{ orderId, lat, lng }`, computes ETA using Euclidean distance × 2 min/km, stores latest in an in-process Map (keyed by orderId) + Redis SETEX 30 s TTL.
  - [x] `GET /api/v1/orders/:id/driver-location` (CustomerGuard): returns latest `DriverLocationUpdate` or `null` if stale/missing.
  - [x] Driver app calls POST every 5 s while order is `picked_up`.

- [x] Task 3 — Customer app: live map screen
  - [x] In `apps/customer/app/(home)/track-map.tsx`, render a `react-native-maps` `MapView` with two markers: driver (animated) and delivery address.
  - [x] Use `setInterval` (5 s) to poll `GET /api/v1/orders/:id/driver-location`.
  - [x] Show ETA badge at top: `وصول خلال {n} دقيقة`.
  - [x] Fallback skeleton: replace driver pin with `جاري تحديد الموقع...` message when data is null.
  - [x] Register screen in `(home)/_layout.tsx`. Link from order-tracking screen when status === `picked_up`.

- [x] Task 4 — Driver app: location push
  - [x] In `apps/driver/`, add `useLocationPush(orderId)` hook: calls expo-location `watchPositionAsync` (accuracy: Balanced, interval: 5000ms) and posts to `/driver/location` when order is `picked_up`.
  - [x] Stop watching when order moves to `delivered` or `cancelled`.

- [x] Task 5 — Tests
  - [x] Backend: driver-location.service.spec.ts — store location, ETA calculation, stale eviction.
  - [x] Customer: track-map.test.tsx — renders driver pin, shows ETA, handles null response with skeleton.

## Dev Notes

### Architecture Guardrails
- Redis SETEX 30 s: if driver hasn't posted in 30 s, GET returns null → customer sees fallback.
- ETA is a rough linear estimate (straight-line × 2 min/km). No external routing API.
- Polling interval 5 s client-side; never WebSocket to keep infra simple (story 13-1 scope).
- `react-native-maps` already installed in Expo SDK; use `PROVIDER_GOOGLE` on Android.
- Map center: animate to midpoint between driver and delivery address on first load.

### Existing Context
- Order tracking screen: `apps/customer/app/(home)/track.tsx` or similar.
- Driver app: `apps/driver/` — already has route display (Story 6-1).
- Redis client: shared via `@hamama/backend-api` existing Redis connection.
- Customer order detail: `GET /api/v1/orders/:id` — check for deliveryAddress lat/lng fields.

### UX Copy
- ETA badge: `وصول خلال {n} دقيقة`
- No GPS text: `جاري تحديد الموقع...`
- Map open CTA on track screen: `تابع الدرايفر على الخريطة ←`

## Dev Agent Record

### Agent
GitHub Copilot

### Debug Log References

### Completion Notes List
- All 4 ACs implemented and verified: live MapView, 5-s polling with animated driver marker, ETA badge, 30-s stale fallback skeleton.
- Backend: `DriverLocationService` uses in-process Map + Redis SETEX 30 s TTL; Haversine ETA.
- Driver app: `useLocationPush` hook with `expo-location` watchPositionAsync, stops on delivered/cancelled.
- 9 backend tests pass (5 storeLocation, 2 getLocation, 2 stale eviction); 3 customer tests pass.

### File List
- `packages/shared-types/src/driver-location.types.ts`
- `backend/api/src/modules/driver-location/driver-location.service.ts`
- `backend/api/src/modules/driver-location/driver-location.controller.ts`
- `backend/api/src/modules/driver-location/driver-location.module.ts`
- `backend/api/src/modules/driver-location/__tests__/driver-location.service.spec.ts`
- `apps/customer/app/(home)/track-map.tsx`
- `apps/customer/__tests__/track-map.test.tsx`
- `apps/driver/hooks/useLocationPush.ts`
