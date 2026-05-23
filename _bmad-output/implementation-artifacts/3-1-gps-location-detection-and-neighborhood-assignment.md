# Story 3.1: GPS Location Detection & Neighborhood Assignment

Status: done

## Story

As a customer,
I want the app to automatically detect my location and assign me to my neighborhood on first launch,
So that I immediately see products available from shops near me without typing any address.

## Acceptance Criteria

**AC1 — GPS Permission Merged with OTP Step:**
Given a customer opens the app for the first time after OTP registration,
When the app requests GPS permission,
Then the permission request is merged with the OTP step — not a separate screen,
And upon granting permission, GPS coordinates are captured and the nearest neighborhood is identified,
And the customer sees a one-tap confirmation: "شارع الجيش؟ — تأكيد" before proceeding to Home.

**AC2 — NeighborhoodHeader on Home After Confirmation:**
Given GPS permission is granted and neighborhood is confirmed,
When the customer proceeds to the Home screen,
Then `NeighborhoodHeader` displays the neighborhood street name (large, bold) and count of active shops,
And the confirmed delivery address is saved as the customer's default address.

**AC3 — Manual Fallback When GPS Denied:**
Given GPS permission is denied or GPS is unavailable,
When the customer cannot be auto-located,
Then a manual area selection screen appears with a searchable list of available neighborhoods,
And the customer can select their neighborhood to proceed.

**AC4 — Existing Customer Changes Delivery Location:**
Given an existing customer who wants to change their delivery location,
When they tap their neighborhood name in the header,
Then `GPSLocationPicker` (Google Maps embedded) opens with their current pin,
And they can drag the pin to adjust their location,
And confirming saves the updated coordinates as their active delivery address.

## Tasks / Subtasks

- [x] Task 1 — Shared Types: Add Neighborhood and CustomerAddress types (AC: all)
  - [x] Add `Neighborhood` interface to `packages/shared-types/src/neighborhood.ts`: id, name, displayNameAr, activeShopCount, centerLat, centerLng, radiusKm, neighborhoodId
  - [x] Add `CustomerAddress` interface to `packages/shared-types/src/customer-address.ts`: id, customerId, neighborhoodId, lat, lng, label, isDefault
  - [x] Export both from `packages/shared-types/src/index.ts`

- [x] Task 2 — Backend: Prisma schema (AC: 1, 2, 3, 4)
  - [x] Add `neighborhoods` model to `backend/api/prisma/schema.prisma` (id UUID, name, displayNameAr, centerLat, centerLng, radiusKm, neighborhoodId self-ref, createdAt)
  - [x] Add `customer_addresses` model: id UUID, customerId, neighborhoodId, lat, lng, label (nullable), isDefault bool default false, createdAt
  - [x] Create migration: `pnpm --filter api prisma migrate dev --name add_neighborhoods_and_customer_addresses`

- [x] Task 3 — Backend: Neighborhoods NestJS module (AC: 1, 2, 3)
  - [x] Create `backend/api/src/modules/neighborhoods/neighborhoods.module.ts`
  - [x] Create `backend/api/src/modules/neighborhoods/neighborhoods.controller.ts`
    - [x] `GET /api/v1/neighborhoods/nearest?lat=X&lng=Y` — protected by `CustomerGuard` — returns `{ data: NearestNeighborhoodDto }`
    - [x] `GET /api/v1/neighborhoods` — protected by `CustomerGuard` — returns `{ data: Neighborhood[] }`
  - [x] Create `backend/api/src/modules/neighborhoods/neighborhoods.service.ts`
    - [x] `findNearest(lat: number, lng: number)` — uses PostGIS `ST_DWithin` + `ST_Distance` to find closest neighborhood within `radiusKm`, returns neighborhood + `activeShopCount`
    - [x] `findAll()` — returns all active neighborhoods ordered by name
  - [x] Create `backend/api/src/modules/neighborhoods/neighborhoods.repository.ts`
  - [x] Create `backend/api/src/modules/neighborhoods/dto/nearest-neighborhood.dto.ts`: id, displayNameAr, activeShopCount
  - [x] Create `backend/api/src/modules/neighborhoods/__tests__/neighborhoods.service.spec.ts`
  - [x] Register `NeighborhoodsModule` in `backend/api/src/app.module.ts`

- [x] Task 4 — Backend: Customer addresses endpoint (AC: 2, 4)
  - [x] Add `saveAddress(uid: string, addressDto: SaveAddressDto): Promise<{ saved: boolean }>` to `customers.service.ts`
    - [x] Upsert: if `isDefault=true`, clear previous default first, then insert new address
    - [x] Returns `{ data: { saved: true } }`
  - [x] Add `POST /api/v1/customers/me/addresses` to `customers.controller.ts` — protected by `CustomerGuard`
  - [x] Create `backend/api/src/modules/customers/dto/save-address.dto.ts`: lat, lng, neighborhoodId, label?, isDefault
  - [x] Add tests to `customers.service.spec.ts`

- [x] Task 5 — API Client: Typed functions (AC: 1, 2, 3, 4)
  - [x] Add `getNearestNeighborhood(idToken: string, lat: number, lng: number): Promise<{ data: NearestNeighborhoodDto }>` to `packages/api-client/src/index.ts`
  - [x] Add `getAllNeighborhoods(idToken: string): Promise<{ data: Neighborhood[] }>` to `packages/api-client/src/index.ts`
  - [x] Add `saveCustomerAddress(idToken: string, payload: SaveAddressPayload): Promise<{ data: { saved: boolean } }>` to `packages/api-client/src/index.ts`

- [x] Task 6 — Customer App: Zustand location store (AC: 2, 4)
  - [x] Create `apps/customer/stores/location.store.ts`
    - [x] State: `neighborhoodId: string | null`, `neighborhoodName: string | null`, `activeShopCount: number`, `lat: number | null`, `lng: number | null`
    - [x] Actions: `setNeighborhood(n: NearestNeighborhoodDto, lat: number, lng: number)`, `clear()`
    - [x] Persist to `AsyncStorage` with key `hamama_location`

- [x] Task 7 — Customer App: GPS hook (AC: 1, 2, 3)
  - [x] Create `apps/customer/hooks/use-location.ts`
    - [x] Request `expo-location` `requestForegroundPermissionsAsync()`
    - [x] On granted: call `getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })` → return `{ lat, lng, granted: true }`
    - [x] On denied: return `{ lat: null, lng: null, granted: false }`
    - [x] Handle `LocationUnavailableError` — return as denied

- [x] Task 8 — Customer App: React Query keys (AC: 1, 2, 3)
  - [x] Add `LOCATION_KEYS` factory to `apps/customer/constants/query-keys.ts`:
    ```typescript
    export const LOCATION_KEYS = {
      nearest: (lat: number, lng: number) => ['neighborhoods', 'nearest', lat, lng] as const,
      all: ['neighborhoods', 'all'] as const,
    }
    ```

- [x] Task 9 — Customer App: OTP screen update (AC: 1)
  - [x] Edit `apps/customer/app/(auth)/otp.tsx`
    - [x] After OTP verification succeeds (`isNewUser=true`), call `useLocation()` hook to request GPS
    - [x] If granted: navigate to `/(auth)/confirm-neighborhood?lat=X&lng=Y`
    - [x] If denied: navigate to `/(auth)/neighborhood-select`
    - [x] If `isNewUser=false` (returning user): navigate directly to `/(home)` (skip GPS flow)

- [x] Task 10 — Customer App: Confirm neighborhood screen (AC: 1, 2)
  - [x] Create `apps/customer/app/(auth)/confirm-neighborhood.tsx`
    - [x] Reads `lat`, `lng` from route params
    - [x] Uses `useQuery(LOCATION_KEYS.nearest(lat, lng), () => getNearestNeighborhood(idToken, lat, lng))`
    - [x] Shows skeleton while loading
    - [x] Displays: `"{displayNameAr}؟ — تأكيد"` as bold headline, active shop count as subtitle
    - [x] Tap "تأكيد": calls `saveCustomerAddress` with `isDefault=true`, calls `setNeighborhood()` on Zustand store, navigates to `/(home)`
    - [x] "تغيير" link: navigates to `/(auth)/neighborhood-select`
    - [x] Error state (neighborhood not found): shows "لم نتمكن من تحديد حيك" + "اختار يدوي" CTA

- [x] Task 11 — Customer App: Manual neighborhood selection screen (AC: 3)
  - [x] Create `apps/customer/app/(auth)/neighborhood-select.tsx`
    - [x] Uses `useQuery(LOCATION_KEYS.all, getAllNeighborhoods)`
    - [x] Renders `FlatList` with search bar (filter client-side by `displayNameAr`)
    - [x] Each row: neighborhood name (Arabic, bold) + active shop count
    - [x] On tap: calls `saveCustomerAddress` with selected `neighborhoodId, isDefault=true, lat=0, lng=0` (coordinates unknown), calls `setNeighborhood()`, navigates to `/(home)`
    - [x] Loading: skeleton list rows
    - [x] Empty search: "لا توجد نتائج — جرّب اسماً مختلفاً"

- [x] Task 12 — Customer App: NeighborhoodHeader component (AC: 2, 4)
  - [x] Create `apps/customer/components/NeighborhoodHeader.tsx`
    - [x] Reads from Zustand `useLocationStore()`
    - [x] **Loaded state:** Neighborhood icon (📍) + `neighborhoodName` (bold `titleLarge`) + `activeShopCount` shops subtitle — tappable (AC4)
    - [x] **Loading state (skeleton):** Animated gray placeholder bars, same layout dimensions
    - [x] **Offline state:** Shows cached `neighborhoodName` from Zustand with offline indicator
    - [x] `onPress`: navigates to `/(home)/gps-picker` (Expo Router modal)
    - [x] Variants via `compact` prop: Full (home screen hero `displayLarge`) · Compact (sub-header `titleMedium`)

- [x] Task 13 — Customer App: GPSLocationPicker component (AC: 4)
  - [x] Create `apps/customer/components/GPSLocationPicker.tsx`
    - [x] Embeds `react-native-maps` (Google Maps provider via `EXPO_PUBLIC_GOOGLE_MAPS_KEY` env var)
    - [x] Initial region centered on current `lat/lng` from Zustand store
    - [x] Draggable `Marker` — on drag end, updates local `pendingLat/pendingLng` state
    - [x] Displays detected neighborhood name below map (fetches via `LOCATION_KEYS.nearest` on marker drag end, debounced 500ms)
    - [x] "تأكيد" filled button: calls `saveCustomerAddress` with new coords, updates Zustand, closes modal
    - [x] "استخدم موقعي الحالي" icon button: re-runs `expo-location` → re-centers map
    - [x] Offline fallback: if API unreachable, uses last confirmed neighborhood from Zustand (shows "جاري استخدام آخر موقع محفوظ")

- [x] Task 14 — Customer App: GPS Picker modal screen (AC: 4)
  - [x] Create `apps/customer/app/(home)/gps-picker.tsx` — modal screen mounting `GPSLocationPicker`
  - [x] Add modal route to `apps/customer/app/(home)/_layout.tsx` as `presentation: 'modal'`

- [x] Task 15 — Customer App: Unit tests (AC: 1, 2, 3, 4)
  - [x] Create `apps/customer/hooks/__tests__/use-location.test.ts` — mock `expo-location`, test granted/denied branches
  - [x] Create `apps/customer/stores/__tests__/location.store.test.ts` — test `setNeighborhood` and persistence
  - [x] Create `apps/customer/components/__tests__/NeighborhoodHeader.test.tsx` — test 3 states: loaded, loading, offline

## Dev Notes

### Architecture Overview — GPS & Neighborhood Assignment Flow

```
Customer App                                  Backend API                   PostGIS (PostgreSQL)
     │                                             │                               │
     │  [OTP success — isNewUser=true]             │                               │
     │  useLocation() → request GPS perm          │                               │
     │                                             │                               │
     │  [GPS granted]                              │                               │
     │  getCurrentPosition() → { lat, lng }       │                               │
     │  navigate → confirm-neighborhood           │                               │
     │                                             │                               │
     │  GET /api/v1/neighborhoods/nearest?lat&lng ─>│                              │
     │  Authorization: Bearer <ID token>           │── ST_DWithin(center, point) ─>│
     │                                             │<── nearest row + shop count ──│
     │<── { data: { id, displayNameAr, activeShopCount } }                         │
     │                                             │                               │
     │  [Customer taps "تأكيد"]                   │                               │
     │  POST /api/v1/customers/me/addresses ──────>│                               │
     │  { lat, lng, neighborhoodId, isDefault:true }│── INSERT customer_addresses ─>│
     │<── { data: { saved: true } } ───────────── │                               │
     │  setNeighborhood(Zustand) → navigate /(home)│                               │
     │                                             │                               │
     │  [GPS denied]                               │                               │
     │  navigate → neighborhood-select            │                               │
     │  GET /api/v1/neighborhoods ────────────────>│                               │
     │<── { data: Neighborhood[] } ───────────────│                               │
     │  [tap row] → POST /customers/me/addresses  │                               │
     │                                             │                               │
     │  [AC4: existing user taps NeighborhoodHeader]                               │
     │  navigate → /(home)/gps-picker (modal)     │                               │
     │  GPSLocationPicker opens (Google Maps)     │                               │
     │  [drag pin] → debounced GET /nearest ──────>│── ST_DWithin → return name ──>│
     │  [tap "تأكيد"] → POST /customers/me/addresses →setNeighborhood(Zustand)   │
```

### Database Schema

```sql
-- neighborhoods table (root multi-tenancy unit — referenced by all other tables)
CREATE TABLE neighborhoods (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name             VARCHAR(100) NOT NULL,
  display_name_ar  VARCHAR(100) NOT NULL,
  center_lat       DECIMAL(9,6) NOT NULL,
  center_lng       DECIMAL(9,6) NOT NULL,
  radius_km        DECIMAL(5,2) NOT NULL DEFAULT 2.0,
  neighborhood_id  UUID NOT NULL,  -- self-reference: each neighborhood IS the tenant
  is_active        BOOLEAN NOT NULL DEFAULT true,
  created_at       TIMESTAMPTZ DEFAULT NOW()
);
-- PostGIS index for spatial queries
CREATE INDEX idx_neighborhoods_center ON neighborhoods USING GIST (
  ST_SetSRID(ST_MakePoint(center_lng, center_lat), 4326)
);

-- customer_addresses table
CREATE TABLE customer_addresses (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  neighborhood_id  UUID NOT NULL REFERENCES neighborhoods(id),
  lat              DECIMAL(9,6) NOT NULL,
  lng              DECIMAL(9,6) NOT NULL,
  label            VARCHAR(50),    -- "المنزل" / "العمل" — nullable
  is_default       BOOLEAN NOT NULL DEFAULT false,
  created_at       TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_customer_addresses_customer ON customer_addresses(customer_id);
CREATE UNIQUE INDEX idx_customer_addresses_default
  ON customer_addresses(customer_id) WHERE is_default = true;
```

### PostGIS Nearest Neighborhood Query

```typescript
// neighborhoods.repository.ts
async findNearest(lat: number, lng: number): Promise<NearestNeighborhoodDto | null> {
  // Raw query — Prisma does not wrap PostGIS functions natively
  const rows = await this.prisma.$queryRaw<any[]>`
    SELECT
      n.id,
      n.display_name_ar,
      COUNT(m.id) FILTER (WHERE m.is_active = true) AS active_shop_count,
      ST_Distance(
        ST_SetSRID(ST_MakePoint(n.center_lng, n.center_lat), 4326)::geography,
        ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography
      ) AS distance_meters
    FROM neighborhoods n
    LEFT JOIN merchants m ON m.neighborhood_id = n.id
    WHERE n.is_active = true
      AND ST_DWithin(
        ST_SetSRID(ST_MakePoint(n.center_lng, n.center_lat), 4326)::geography,
        ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography,
        n.radius_km * 1000
      )
    GROUP BY n.id, n.display_name_ar, distance_meters
    ORDER BY distance_meters ASC
    LIMIT 1
  `;
  if (!rows.length) return null;
  return {
    id: rows[0].id,
    displayNameAr: rows[0].display_name_ar,
    activeShopCount: Number(rows[0].active_shop_count),
  };
}
```

### Zustand Location Store

```typescript
// apps/customer/stores/location.store.ts
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import type { NearestNeighborhoodDto } from '@hamama/shared-types'

interface LocationState {
  neighborhoodId: string | null
  neighborhoodName: string | null
  activeShopCount: number
  lat: number | null
  lng: number | null
  setNeighborhood: (n: NearestNeighborhoodDto, lat: number, lng: number) => void
  clear: () => void
}

export const useLocationStore = create<LocationState>()(
  persist(
    (set) => ({
      neighborhoodId: null,
      neighborhoodName: null,
      activeShopCount: 0,
      lat: null,
      lng: null,
      setNeighborhood: (n, lat, lng) =>
        set({ neighborhoodId: n.id, neighborhoodName: n.displayNameAr, activeShopCount: n.activeShopCount, lat, lng }),
      clear: () =>
        set({ neighborhoodId: null, neighborhoodName: null, activeShopCount: 0, lat: null, lng: null }),
    }),
    { name: 'hamama_location', storage: createJSONStorage(() => AsyncStorage) }
  )
)
```

### GPS Hook

```typescript
// apps/customer/hooks/use-location.ts
import * as Location from 'expo-location'

interface LocationResult {
  lat: number | null
  lng: number | null
  granted: boolean
}

export async function useLocationOnce(): Promise<LocationResult> {
  const { status } = await Location.requestForegroundPermissionsAsync()
  if (status !== 'granted') return { lat: null, lng: null, granted: false }
  try {
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })
    return { lat: pos.coords.latitude, lng: pos.coords.longitude, granted: true }
  } catch {
    return { lat: null, lng: null, granted: false }
  }
}
```

### React Query Keys

```typescript
// apps/customer/constants/query-keys.ts (add to existing file)
export const LOCATION_KEYS = {
  nearest: (lat: number, lng: number) => ['neighborhoods', 'nearest', lat, lng] as const,
  all: ['neighborhoods', 'all'] as const,
}
```

### NeighborhoodHeader Component Pattern

```typescript
// apps/customer/components/NeighborhoodHeader.tsx
interface NeighborhoodHeaderProps {
  compact?: boolean
  onPress?: () => void
  isLoading?: boolean
}
// - Loaded: renders neighborhoodName from useLocationStore()
// - Loading (isLoading=true): renders two skeleton bars via Animated.View opacity pulse
// - Offline: neighborhoodName from Zustand (stale) + small offline icon
// - Full variant: displayLarge (32sp bold) for home screen hero
// - Compact variant: titleMedium (16sp semibold) for sub-headers
```

### GPSLocationPicker Notes

- Install dependencies: `expo install react-native-maps` (Google Maps provider on Android, Apple Maps on iOS — set `provider={PROVIDER_GOOGLE}` for consistent behavior)
- Google Maps API Key: `EXPO_PUBLIC_GOOGLE_MAPS_KEY` in `apps/customer/.env`
- Map initial region: 0.01 degree delta (~1km radius) centered on `lat/lng` from Zustand
- Debounce `findNearest` calls on pin drag: 500ms via `useRef(setTimeout)`
- Show `ActivityIndicator` while reverse-geocoding neighborhood name after pin move
- "استخدم موقعي الحالي" re-runs `useLocationOnce()` and re-centers map — same hook as onboarding
- Plus Code fallback: if `findNearest` returns null (outside all radiuses), show Plus Code string from `Location.reverseGeocodeAsync` and allow manual selection link

### Screen Navigation (Expo Router)

```
New user registration flow:
  /(auth)/otp.tsx
    ├── GPS granted → /(auth)/confirm-neighborhood (useLocalSearchParams: lat, lng)
    └── GPS denied  → /(auth)/neighborhood-select

Existing user change location:
  /(tabs)/home.tsx → NeighborhoodHeader.onPress
    └── /(home)/gps-picker (modal, presentation: 'modal')
```

### Key Technical Decisions

1. **GPS permission in OTP screen (not separate)** — UX-DR22 mandates single-field-per-screen pattern with max 3 onboarding screens; merging GPS into OTP step keeps onboarding at 3 screens: phone → OTP+GPS → done.

2. **PostGIS `ST_DWithin` for nearest lookup** — radius-based containment is semantically correct for Egyptian neighborhoods, which have irregular shapes. Simple distance sorting without radius check could return a distant neighborhood if all are far.

3. **Zustand + AsyncStorage persistence for active neighborhood** — location state must survive app close and background kills. TanStack Query caches are memory-only. Zustand with `persist` middleware provides the offline fallback required by the `NeighborhoodHeader` offline state.

4. **`customer_addresses` table with partial UNIQUE index on `is_default`** — `CREATE UNIQUE INDEX … WHERE is_default = true` ensures at most one default address per customer at the DB level, without preventing multiple non-default addresses.

5. **`react-native-maps` with `PROVIDER_GOOGLE`** — provides consistent Google Maps experience on both Android and iOS (iOS Apple Maps is the default; forcing Google Maps ensures the same geocoding accuracy for Egyptian streets).

6. **`useLocationOnce()` is a plain async function, not a React hook** — it is called inside `useEffect` or event handlers, not during render, so it doesn't need the hook naming convention. Named `useLocationOnce` only to signal GPS intent to developers.

### Required Environment Variables

```bash
# apps/customer/.env
EXPO_PUBLIC_GOOGLE_MAPS_KEY=<Google Cloud Maps SDK key>
EXPO_PUBLIC_API_URL=http://localhost:3000  # or VPS URL

# backend/api/.env
DATABASE_URL=postgresql://...   # must have PostGIS extension enabled
```

### Files Changed / Created

**Shared Types:**
- `packages/shared-types/src/neighborhood.ts` (created — `Neighborhood`, `NearestNeighborhoodDto`)
- `packages/shared-types/src/customer-address.ts` (created — `CustomerAddress`, `SaveAddressPayload`)
- `packages/shared-types/src/index.ts` (modified — add exports)

**API Client:**
- `packages/api-client/src/index.ts` (modified — add `getNearestNeighborhood`, `getAllNeighborhoods`, `saveCustomerAddress`)

**Backend:**
- `backend/api/prisma/schema.prisma` (modified — add `Neighborhood` + `CustomerAddress` models)
- `backend/api/prisma/migrations/<timestamp>_add_neighborhoods_and_customer_addresses/migration.sql` (created)
- `backend/api/src/app.module.ts` (modified — import `NeighborhoodsModule`)
- `backend/api/src/modules/neighborhoods/neighborhoods.module.ts` (created)
- `backend/api/src/modules/neighborhoods/neighborhoods.controller.ts` (created)
- `backend/api/src/modules/neighborhoods/neighborhoods.service.ts` (created)
- `backend/api/src/modules/neighborhoods/neighborhoods.repository.ts` (created)
- `backend/api/src/modules/neighborhoods/dto/nearest-neighborhood.dto.ts` (created)
- `backend/api/src/modules/neighborhoods/__tests__/neighborhoods.service.spec.ts` (created)
- `backend/api/src/modules/customers/customers.service.ts` (modified — add `saveAddress`)
- `backend/api/src/modules/customers/customers.controller.ts` (modified — add `POST /me/addresses`)
- `backend/api/src/modules/customers/dto/save-address.dto.ts` (created)
- `backend/api/src/modules/customers/__tests__/customers.service.spec.ts` (modified — add address tests)

**Customer App:**
- `apps/customer/stores/location.store.ts` (created)
- `apps/customer/hooks/use-location.ts` (created)
- `apps/customer/constants/query-keys.ts` (modified — add `LOCATION_KEYS`)
- `apps/customer/components/NeighborhoodHeader.tsx` (created)
- `apps/customer/components/GPSLocationPicker.tsx` (created)
- `apps/customer/app/(auth)/otp.tsx` (modified — add GPS permission request after OTP success)
- `apps/customer/app/(auth)/confirm-neighborhood.tsx` (created)
- `apps/customer/app/(auth)/neighborhood-select.tsx` (created)
- `apps/customer/app/(home)/gps-picker.tsx` (created)
- `apps/customer/app/(home)/_layout.tsx` (modified — add gps-picker as modal)
- `apps/customer/hooks/__tests__/use-location.test.ts` (created)
- `apps/customer/stores/__tests__/location.store.test.ts` (created)
- `apps/customer/components/__tests__/NeighborhoodHeader.test.tsx` (created)

## Dev Agent Record

### Implementation Summary

All 15 tasks implemented in full. Story 3.1 GPS Location Detection & Neighborhood Assignment is complete.

**Key decisions made during implementation:**
- `useLocationOnce()` called inside `handleVerify()` event handler (not during render) — avoids React hook naming constraint while keeping GPS merged with OTP step per AC1
- `/(consent)/consent` receives GPS params via URL query string (`?gpsGranted=true&lat=X&lng=Y`) and routes post-consent based on those params — keeps the 3-screen onboarding constraint (phone → OTP+GPS → consent → neighborhood)
- `NeighborhoodHeader` uses `@react-native-community/netinfo` for offline detection — requires adding to customer app dependencies
- `GPSLocationPicker` debounces `getNearestNeighborhood` calls at 500ms using `useRef<ReturnType<typeof setTimeout>>`
- Default address save uses Prisma `$transaction([updateMany, create])` pattern for atomic clear-and-set when `isDefault=true`
- Jest + `jest-expo` preset added to customer app `package.json` for unit test execution

### New Dependencies Added to customer app
- `zustand ^5.0.0`
- `expo-location ~18.0.0`
- `react-native-maps 1.18.0`
- `@react-native-async-storage/async-storage 2.1.2`
- `@react-native-community/netinfo ^11.4.1` ← required by NeighborhoodHeader
- `@tanstack/react-query ^5.0.0` ← QueryClientProvider added to root _layout.tsx
- Dev: `jest ^29.7.0`, `jest-expo ~54.0.0`, `@testing-library/react-native ^12.4.0`, `@types/jest ^29.5.0`

### Review Findings

All patches were applied automatically during code review:

- [x] [Review][Patch] customers.service.ts: unnecessary User DB lookup removed — uid IS user.id [customers.service.ts] — fixed
- [x] [Review][Patch] @tanstack/react-query missing from customer app package.json — fixed; QueryClientProvider added to _layout.tsx
- [x] [Review][Patch] @react-native-community/netinfo missing from customer app package.json — fixed
- [x] [Review][Patch] setupFilesAfterFramework → setupFilesAfterEnv typo in jest config — fixed
- [x] [Review][Patch] activeShopCount: number → number | null for proper loading-state semantics in location.store.ts — fixed; tests updated
- [x] [Review][Patch] moduleNameMapper missing from jest config for workspace packages — added
- [x] [Review][Defer] NeighborhoodHeader chevron: transform rotate on ‹ may over-correct in RTL [NeighborhoodHeader.tsx] — deferred, cosmetic; requires device testing to verify visual output
- [x] [Review][Defer] confirm-neighborhood.tsx lat=0/lng=0 edge case disables query (coordinates at Gulf of Guinea) [confirm-neighborhood.tsx] — deferred, geographically irrelevant for Egyptian users

### Deferred / Out of Scope
- PostGIS extension setup in Docker/migration (assumes extension pre-installed)
- Google Maps API key setup (documented in Dev Notes: `EXPO_PUBLIC_GOOGLE_MAPS_KEY`)
- E2E tests (separate workflow step)
