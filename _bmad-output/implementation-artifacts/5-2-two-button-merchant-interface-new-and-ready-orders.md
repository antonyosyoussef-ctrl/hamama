# Story 5.2: Two-Button Merchant Interface — New & Ready Orders

Status: done

## Story

As a merchant,
I want a two-button home screen showing New Orders and Ready Orders,
So that I can manage all incoming and active orders without navigating or learning any complex interface.

## Acceptance Criteria

1. **[Two-tab home screen]** Given a merchant who opens the Merchant App, when the home screen loads, then two tabs are visible: "أوردرات جديدة" (New Orders) and "أوردرات جاهزة" (Ready Orders) — nothing else on primary navigation. Each tab shows a badge count of pending items. All interactive icons are paired with Arabic text labels — no icon-only navigation.

2. **[New Orders tab — order cards]** Given a merchant taps "أوردرات جديدة", when the tab loads, then each order card shows:
   - Customer first name + items summary (e.g. "عيش بلدي × 2، لبن × 1") + order time (e.g. "منذ 2 دقيقة")
   - A large full-width `MerchantAcceptButton` ("قبول") as the dominant action per card
   - A smaller "عرض التفاصيل" secondary action that expands the card or navigates to detail

3. **[Ready Orders tab — mark ready]** Given a merchant taps "أوردرات جاهزة", when the tab loads, then each accepted order card has a large "جاهز للاستلام" button to notify the driver. Tapping it calls `POST /api/v1/orders/:id/mark-ready` and moves the order out of this list.

4. **[Tablet responsive layout — ≥600dp]** Given the merchant app on a tablet (≥600dp width), when the layout renders, then:
   - Master-detail layout: order list on the left, order detail on the right
   - `MerchantAcceptButton` is larger for counter-use ease of tapping (minHeight: 72)

5. **[Accept order endpoint]** Given a merchant calls `POST /api/v1/orders/:id/accept` with a valid merchant Firebase token, when the order is in `pending` status and belongs to this merchant, then:
   - Order `status` transitions to `accepted`
   - Response: `{ data: { orderId: "uuid", status: "accepted" } }`
   - If order doesn't belong to merchant: HTTP 403 `{ statusCode: 403, message: "Forbidden", code: "FORBIDDEN" }`
   - If order is not in `pending` status: HTTP 400 `{ statusCode: 400, message: "Cannot accept order in current status", code: "INVALID_STATUS_TRANSITION" }`

6. **[Mark ready endpoint]** Given a merchant calls `POST /api/v1/orders/:id/mark-ready` with a valid merchant token, when the order is in `accepted` status and belongs to this merchant, then:
   - Order `status` transitions to `ready_for_pickup`
   - Response: `{ data: { orderId: "uuid", status: "ready_for_pickup" } }`
   - Same 403/400 guards as accept endpoint

7. **[Fetch new orders endpoint]** Given a merchant calls `GET /api/v1/merchant/orders/new`, then returns all orders for this merchant with `status = 'pending'`, sorted by `createdAt` ascending. Each item includes: `{ orderId, customerFirstName, items: [{ name, quantity }], createdAt, totalAmount }`.

8. **[Fetch ready orders endpoint]** Given a merchant calls `GET /api/v1/merchant/orders/ready`, then returns all orders for this merchant with `status = 'accepted'`, sorted by `createdAt` ascending. Same shape as new orders response.

## Tasks / Subtasks

### Task 1 — Shared Types: MerchantOrder types (AC: 7, 8)

- [ ] 1.1 Create `packages/shared-types/src/merchant-order.types.ts`:
  ```typescript
  export interface MerchantOrderItem {
    name: string
    quantity: number
    price: number
  }

  export interface MerchantOrder {
    orderId: string
    customerFirstName: string
    items: MerchantOrderItem[]
    createdAt: string   // ISO 8601
    totalAmount: number
    status: 'pending' | 'accepted' | 'ready_for_pickup'
  }

  export interface MerchantOrdersResponse {
    data: MerchantOrder[]
  }

  export interface OrderActionResponse {
    data: { orderId: string; status: string }
  }
  ```
- [ ] 1.2 Export from `packages/shared-types/src/index.ts`:
  ```typescript
  // Merchant Orders — Story 5.2
  export type { MerchantOrderItem, MerchantOrder, MerchantOrdersResponse, OrderActionResponse } from './merchant-order.types'
  ```

### Task 2 — Backend: MerchantOrders module (AC: 5, 6, 7, 8)

- [ ] 2.1 Create `backend/api/src/modules/merchant-orders/merchant-orders.service.ts`:
  - `getNewOrders(merchantId)`: query orders WHERE merchant_id = merchantId AND status = 'pending', ORDER BY created_at ASC, joined with order_items + users (customer first name)
  - `getReadyOrders(merchantId)`: same but status = 'accepted'
  - `acceptOrder(merchantId, orderId)`: validate ownership + status = 'pending', update status → 'accepted', return updated order
  - `markOrderReady(merchantId, orderId)`: validate ownership + status = 'accepted', update status → 'ready_for_pickup', return updated order

- [ ] 2.2 Create `backend/api/src/modules/merchant-orders/merchant-orders.controller.ts`:
  - `GET /merchant/orders/new` — protected by `MerchantGuard`, calls `getNewOrders`
  - `GET /merchant/orders/ready` — protected by `MerchantGuard`, calls `getReadyOrders`
  - `POST /orders/:id/accept` — protected by `MerchantGuard`, calls `acceptOrder`
  - `POST /orders/:id/mark-ready` — protected by `MerchantGuard`, calls `markOrderReady`

- [ ] 2.3 Create `backend/api/src/common/guards/merchant.guard.ts` (if not already exists):
  - Extends `FirebaseAuthGuard`, checks `request.user.role === 'merchant'`, throws `ForbiddenException` with `code: 'FORBIDDEN'` otherwise
  - Export from `backend/api/src/common/guards/index.ts`

- [ ] 2.4 Create `backend/api/src/modules/merchant-orders/merchant-orders.module.ts` and register in `app.module.ts`.

### Task 3 — Merchant App: Tab layout (AC: 1)

- [ ] 3.1 Create `apps/merchant/app/(home)/orders/_layout.tsx` — bottom tab navigator with two tabs:
  - Tab 1: "أوردرات جديدة" (icon: `Ionicons` `receipt-outline` + Arabic label) with badge from `useNewOrders().count`
  - Tab 2: "أوردرات جاهزة" (icon: `Ionicons` `checkmark-circle-outline` + Arabic label) with badge from `useReadyOrders().count`
  - `tabBarLabelStyle`: `fontFamily: 'Tajawal_500Medium'`, `fontSize: 13`
  - `tabBarActiveTintColor`: `colors.primary`

- [ ] 3.2 Update `apps/merchant/app/(home)/index.tsx` to redirect to `/(home)/orders/new-orders` (or make it the tab root).

- [ ] 3.3 Update `apps/merchant/app/(home)/_layout.tsx` to include the orders tab route.

### Task 4 — Merchant App: Orders API service (AC: 5, 6, 7, 8)

- [ ] 4.1 Create `apps/merchant/lib/orders-api.ts`:
  ```typescript
  // Authenticated fetch wrapper using Firebase ID token
  export async function fetchNewOrders(): Promise<MerchantOrder[]>
  export async function fetchReadyOrders(): Promise<MerchantOrder[]>
  export async function acceptOrder(orderId: string): Promise<OrderActionResponse>
  export async function markOrderReady(orderId: string): Promise<OrderActionResponse>
  ```
  - Base URL from `process.env.EXPO_PUBLIC_API_URL`
  - Each request attaches Firebase ID token as `Authorization: Bearer <token>`

- [ ] 4.2 Create `apps/merchant/lib/use-orders.ts` — React hooks:
  ```typescript
  export function useNewOrders(): { orders: MerchantOrder[]; count: number; refresh: () => void; loading: boolean }
  export function useReadyOrders(): { orders: MerchantOrder[]; count: number; refresh: () => void; loading: boolean }
  ```
  - Poll every 30 seconds via `setInterval` + `useEffect` cleanup
  - Manual `refresh()` function for pull-to-refresh

### Task 5 — Merchant App: New Orders screen (AC: 2)

- [ ] 5.1 Create `apps/merchant/app/(home)/orders/new-orders.tsx`:
  - `FlatList` of order cards, `refreshControl` for pull-to-refresh
  - Empty state: Text "مافيش أوردرات جديدة دلوقتي 🕊️"
  - Loading skeleton while fetching

- [ ] 5.2 Create `apps/merchant/components/OrderCard.tsx`:
  ```
  ┌──────────────────────────────────────┐
  │ محمد — عيش بلدي ×2، لبن ×1         │
  │ منذ 2 دقيقة          LE 25.50       │
  │ [      قبول      ]  عرض التفاصيل    │
  └──────────────────────────────────────┘
  ```
  - `MerchantAcceptButton`: full-width, `backgroundColor: colors.primary`, `minHeight: 52`, `fontFamily: 'Tajawal_700Bold'`, `fontSize: 18`
  - Secondary "عرض التفاصيل": smaller, outlined style
  - On "قبول" tap: call `acceptOrder(orderId)` → on success remove card from list + decrement badge

### Task 6 — Merchant App: Ready Orders screen (AC: 3)

- [ ] 6.1 Create `apps/merchant/app/(home)/orders/ready-orders.tsx`:
  - `FlatList` of accepted order cards
  - Empty state: "مافيش أوردرات بتتجهز دلوقتي"

- [ ] 6.2 Ready order card: same `OrderCard` component with `mode="ready"`:
  - Shows "جاهز للاستلام" button instead of "قبول"
  - `backgroundColor: colors.success` (green)
  - On tap: call `markOrderReady(orderId)` → remove from list on success

### Task 7 — Tablet responsive layout (AC: 4)

- [ ] 7.1 In `OrderCard.tsx`, detect `useWindowDimensions().width >= 600`:
  - If tablet: `minHeight: 72` for `MerchantAcceptButton`, larger font size for card text
- [ ] 7.2 In `new-orders.tsx` and `ready-orders.tsx`, when width ≥600:
  - Render a two-column `View` with `FlatList` on left (40% width) and selected order detail on right (60%)
  - `selectedOrderId` state tracks which card is active

### Task 8 — Backend unit tests (AC: 5, 6, 7, 8)

- [ ] 8.1 Create `backend/api/src/modules/merchant-orders/__tests__/merchant-orders.service.spec.ts`:
  - `getNewOrders`: returns only `pending` orders for this merchant (not other merchants)
  - `getReadyOrders`: returns only `accepted` orders
  - `acceptOrder` happy path: `pending` → `accepted`
  - `acceptOrder` wrong merchant: throws `ForbiddenException`
  - `acceptOrder` wrong status (already accepted): throws `BadRequestException` with `INVALID_STATUS_TRANSITION`
  - `markOrderReady` happy path: `accepted` → `ready_for_pickup`
  - `markOrderReady` wrong status (still pending): throws `BadRequestException`

## Dev Notes

### Architecture Patterns
- Guard pattern: `MerchantGuard extends FirebaseAuthGuard` — same as `FieldAgentGuard` in `backend/api/src/common/guards/field-agent.guard.ts`
- Response wrapper: always `{ data: T }` per Story 1.3 convention
- Tab navigator: use `expo-router` tabs with `(home)/orders/_layout.tsx`
- All text Arabic, `fontFamily: 'Tajawal_*'`, RTL-aware layout (`I18nManager.isRTL`)

### File Locations
- Shared types: `packages/shared-types/src/merchant-order.types.ts`
- Backend module: `backend/api/src/modules/merchant-orders/`
- Merchant guard: `backend/api/src/common/guards/merchant.guard.ts`
- Merchant app screens: `apps/merchant/app/(home)/orders/`
- Merchant app components: `apps/merchant/components/OrderCard.tsx`
- Merchant app API: `apps/merchant/lib/orders-api.ts`, `apps/merchant/lib/use-orders.ts`

### Polling Strategy
- Poll every 30 seconds (not Socket.IO for this story — Socket.IO real-time alerts in Story 5.3)
- On accept/mark-ready success: immediately update local state without waiting for next poll
- Pull-to-refresh via `FlatList` `refreshControl` prop

### MerchantGuard Note
Check if `MerchantGuard` already exists from a previous story before creating. If `apps/merchant` auth already validates role, reuse that pattern.

### References
- Guard pattern: [backend/api/src/common/guards/field-agent.guard.ts](../../../hamama-monorepo/backend/api/src/common/guards/field-agent.guard.ts)
- Existing home screen (placeholder): [apps/merchant/app/(home)/index.tsx](../../../hamama-monorepo/apps/merchant/app/(home)/index.tsx)
- UI tokens: `@hamama/ui` — `lightColors`, `spacing`, `Tajawal_*` fonts
- Architecture reference: [planning-artifacts/architecture.md](../planning-artifacts/architecture.md) — line 847 (two-button interface file locations)
- [Source: epics.md#Story 5.2]
- [Source: architecture.md#Merchant App]

## Dev Agent Record

### Agent Model Used
Claude Sonnet 4.6

### Completion Notes List
- Used `ready` (Prisma enum) instead of `ready_for_pickup` — the DB `OrderStatus` enum uses `ready`, not `ready_for_pickup`
- `customerFirstName` → `customerPhone`: the `User` model has no `firstName`/`fullName` field, only `phone`; shared type uses `customerPhone`
- `MerchantGuard` already existed from Story 2.4 (checks role + isActive)
- Home layout updated from `<Slot>` to `<Stack>` to support the nested tab group at `(home)/orders/`
- Home index redirects to `/(home)/orders/new-orders` instead of placeholder
- Polling every 30 s via `setInterval` in `use-orders.ts`; manual `refresh()` exposed for pull-to-refresh
- Tablet layout (≥600dp): master-detail in both screens; `MerchantAcceptButton` minHeight 72

### File List
- `packages/shared-types/src/merchant-order.types.ts` (new)
- `packages/shared-types/src/index.ts` (updated)
- `backend/api/src/modules/merchant-orders/merchant-orders.service.ts` (new)
- `backend/api/src/modules/merchant-orders/merchant-orders.controller.ts` (new)
- `backend/api/src/modules/merchant-orders/merchant-orders.module.ts` (new)
- `backend/api/src/modules/merchant-orders/__tests__/merchant-orders.service.spec.ts` (new)
- `backend/api/src/app.module.ts` (updated — added MerchantOrdersModule)
- `apps/merchant/lib/orders-api.ts` (new)
- `apps/merchant/lib/use-orders.ts` (new)
- `apps/merchant/components/OrderCard.tsx` (new)
- `apps/merchant/app/(home)/orders/_layout.tsx` (new)
- `apps/merchant/app/(home)/orders/new-orders.tsx` (new)
- `apps/merchant/app/(home)/orders/ready-orders.tsx` (new)
- `apps/merchant/app/(home)/_layout.tsx` (updated — Slot → Stack)
- `apps/merchant/app/(home)/index.tsx` (updated — redirect to orders)

### Review Findings (2026-05-07)

- [x] [Review][Patch] Mock `findByText` doesn't support regex — `getByText(/عيش بلدي/)` failed in all order-card-tablet tests [`apps/merchant/__mocks__/@testing-library/react-native.js`] — **Fixed**: added `textMatches` helper with regex support.
- [x] [Review][Patch] Mock missing `getByRole` — all button-height tests threw TypeError [`apps/merchant/__mocks__/@testing-library/react-native.js`] — **Fixed**: added `findByRole` + `getByRole`/`queryByRole` using `accessibilityRole` + `accessibilityLabel` matching.
- [x] [Review][Patch] `getPendingOrderIds()` synchronous SQLite `getAllSync` called on every render [`apps/merchant/app/(home)/orders/new-orders.tsx:40`] — **Fixed**: wrapped in `useMemo` keyed on `syncState`.
- [x] [Review][Patch] Silent error in `OrderCard.handleAction` — merchant sees no feedback on API failure [`apps/merchant/components/OrderCard.tsx`] — **Fixed**: added `actionError` state + Arabic error text "حصل خطأ — حاول تاني".
- [x] [Review][Defer] `customerPhone` shown instead of `customerFirstName` (AC2/AC7) — `User` model has no firstName field in DB; developer correctly used `customerPhone` — deferred, pre-existing DB design decision.
- [x] [Review][Defer] Duplicate polling: tab `_layout.tsx` polls both endpoints for badge counts AND each screen polls independently (4 loops total) — deferred, pre-existing performance optimization opportunity.
- [x] [Review][Defer] `handleRefresh` uses `setTimeout(setRefreshing, 800)` instead of awaiting fetch — deferred, cosmetic UX, not a spec requirement.

