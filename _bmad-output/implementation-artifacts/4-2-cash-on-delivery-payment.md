# Story 4.2: Cash on Delivery Payment

Status: done

<!-- Story 4.2 — Epic 4: Order Placement, Payment & Real-Time Tracking -->
<!-- Depends on: Story 4.1 (checkout flow, order creation) -->
<!-- FR-04.1: The system shall support Cash on Delivery as a payment method -->

## Story

As a customer,
I want to pay with cash when my order arrives,
so that I can use Hamama without needing a digital wallet or bank card.

## Acceptance Criteria

### AC1 — COD Order Creation & Cash Amount Display
**Given** a customer selects "كاش عند الاستلام" at checkout (already handled in Story 4.1)
**When** the order is confirmed and the confirmation screen appears
**Then** the order is created with `payment_method: 'cash_on_delivery'` and `payment_status: 'pending_cash'`
**And** the customer sees the exact cash amount to prepare: "جهّز [X] جنيه عند الاستلام"
**And** the "جهّز المبلغ" message appears prominently on the order confirmation screen
**And** the order tracking screen also shows a COD badge with the cash amount to prepare

### AC2 — Driver Cash Collection Info
**Given** a driver is assigned a COD order
**When** the order data is fetched
**Then** the order includes `paymentMethod: 'cash_on_delivery'` and `cashAmountDue` (total amount)
**And** the driver API response includes a `cashCollection` object: `{ required: true, amount: X }`
**And** backend endpoints are ready for driver to record cash collection at delivery

### AC3 — Cash Delivery Confirmation & Reconciliation
**Given** a driver delivers a COD order
**When** they call `POST /api/v1/orders/:orderId/confirm-cash-delivery`
**Then** the request body includes `{ cashCollectedAmount: X }`
**And** the order `payment_status` transitions from `'pending_cash'` to `'cash_collected'`
**And** the order `status` transitions to `'delivered'`
**And** a record is inserted into `order_status_history` with `from_status → to_status`
**And** the `cash_collected_amount` and `cash_collected_at` are persisted on the order for reconciliation
**And** no electronic payment confirmation is needed — only cash recording

### AC4 — COD Order Tracking Badge
**Given** a customer has an active COD order
**When** the order tracking/detail screen renders
**Then** a visible COD badge shows: "💵 كاش عند الاستلام — جهّز [X] ج.م"
**And** the badge uses `surfaceVariant` background with cash icon, clearly distinguishable from digital payment orders

### AC5 — Cash Amount Validation
**Given** a driver records cash collection
**When** the `cashCollectedAmount` differs from the order `totalAmount`
**Then** the cash is still recorded (drivers may receive exact change or round up)
**And** a `cashDiscrepancy` flag is set if `|collected - due| > 0.01`
**And** discrepancies are logged for admin reconciliation review

## Tasks / Subtasks

### Task 1 — Prisma Schema: Add COD Fields to Order (AC: 1, 3, 5)
- [x] 1.1 Add to `Order` model in `schema.prisma`:
  - `paymentStatus String? @map("payment_status") @db.VarChar(30)` — tracks: `null` (non-COD), `'pending_cash'`, `'cash_collected'`
  - `cashCollectedAmount Decimal? @map("cash_collected_amount") @db.Decimal(10, 2)`
  - `cashCollectedAt DateTime? @map("cash_collected_at") @db.Timestamptz()`
  - `cashCollectedByDriverId String? @map("cash_collected_by_driver_id") @db.Uuid`
- [x] 1.2 Generate and apply Prisma migration: `npx prisma migrate dev --name add-cod-fields`

### Task 2 — Shared Types: Add COD Types (AC: 1, 2, 3)
- [x] 2.1 Create `packages/shared-types/src/cod.types.ts`:
  ```typescript
  export type PaymentStatus = 'pending_cash' | 'cash_collected' | null

  export interface CashCollectionInfo {
    required: boolean
    amountDue: number
  }

  export interface ConfirmCashDeliveryRequest {
    cashCollectedAmount: number
  }

  export interface ConfirmCashDeliveryResponse {
    orderId: string
    status: 'delivered'
    paymentStatus: 'cash_collected'
    cashCollectedAmount: number
    cashDiscrepancy: boolean
  }
  ```
- [x] 2.2 Add `cashAmountDue` to `CreateOrderResponse` in `checkout.types.ts`
- [x] 2.3 Export COD types from `packages/shared-types/src/index.ts`

### Task 3 — Backend: Update Order Creation for COD (AC: 1)
- [x] 3.1 Update `orders.service.ts` `createOrder()`:
  - When `paymentMethod === 'cash_on_delivery'`: set `paymentStatus: 'pending_cash'`
  - Include `cashAmountDue: totalAmount` in response
- [x] 3.2 Update unit tests for COD order creation

### Task 4 — Backend: Cash Delivery Confirmation Endpoint (AC: 2, 3, 5)
- [x] 4.1 Create `backend/api/src/modules/orders/dto/confirm-cash-delivery.dto.ts`
- [x] 4.2 Add `confirmCashDelivery()` to `orders.service.ts`:
  - Validate order exists and belongs to driver's assigned orders
  - Validate order is COD (`payment_method = 'cash_on_delivery'`)
  - Validate order status allows delivery (not already delivered/cancelled)
  - Record cash: `cashCollectedAmount`, `cashCollectedAt = now()`, `cashCollectedByDriverId`
  - Update `paymentStatus: 'cash_collected'`
  - Update `status: 'delivered'`
  - Insert `order_status_history` record
  - Flag discrepancy if `|collected - totalAmount| > 0.01`
  - Fire delivery notification to customer (async)
- [x] 4.3 Add endpoint to `orders.controller.ts`:
  ```
  POST /api/v1/orders/:orderId/confirm-cash-delivery
  @UseGuards(DriverGuard)
  ```
- [x] 4.4 Create unit tests: `confirm-cash-delivery.service.spec.ts`
  - Test: valid COD delivery → status 'delivered', payment_status 'cash_collected'
  - Test: exact amount match → cashDiscrepancy: false
  - Test: amount mismatch → cashDiscrepancy: true, still records
  - Test: non-COD order → throws BadRequestException
  - Test: already delivered order → throws BadRequestException
  - Test: cancelled order → throws BadRequestException
  - Test: order not found → throws NotFoundException
  - Test: status history record created

### Task 5 — Backend: Order Detail with COD Info (AC: 2, 4)
- [x] 5.1 Add `getOrderDetail()` to `orders.service.ts` — returns order with COD cash collection info
- [x] 5.2 Add `GET /api/v1/orders/:orderId` endpoint to controller (CustomerGuard)
- [x] 5.3 Unit test: COD order returns `cashCollection: { required: true, amount: X }`
- [x] 5.4 Unit test: non-COD order returns `cashCollection: { required: false, amount: 0 }`

### Task 6 — API Client: Add COD Endpoints (AC: 3, 4)
- [x] 6.1 Add `getOrderDetail()` to `packages/api-client/src/index.ts`
- [x] 6.2 Add `confirmCashDelivery()` to api-client (for driver app future use)

### Task 7 — Customer App: COD Messaging on Order Confirmation (AC: 1)
- [x] 7.1 Update `order-confirmation.tsx`:
  - Pass `paymentMethod` and `cashAmountDue` to confirmation screen
  - If COD: show prominent "جهّز [totalAmount] ج.م عند الاستلام" banner with 💵 icon
  - Banner uses Terracotta Gold background, white text, rounded corners

### Task 8 — Customer App: Order Detail Screen with COD Badge (AC: 4)
- [x] 8.1 Create `apps/customer/app/(home)/order/[id].tsx` — order detail/tracking screen
  - Fetch order detail via `GET /api/v1/orders/:orderId`
  - Show order status, items summary, delivery info
  - If COD: show COD badge "💵 كاش عند الاستلام — جهّز [X] ج.م"
  - Badge styled with `surfaceVariant` background
- [x] 8.2 Create `apps/customer/hooks/useOrderDetail.ts` — TanStack Query hook for order detail

## Dev Notes

### Architecture Patterns
- **API response pattern**: Always wrapped `{ data: T }` — never raw objects [Source: architecture.md#Format Patterns]
- **API error pattern**: `{ statusCode, message, code, timestamp }` [Source: architecture.md#Format Patterns]
- **REST endpoint convention**: `/api/v1/` prefix, plural kebab-case [Source: architecture.md#Naming Patterns]
- **NestJS Guards**: `DriverGuard` for driver endpoints, `CustomerGuard` for customer endpoints [Source: architecture.md#Role Guards]
- **Database naming**: snake_case, UUID primary keys [Source: architecture.md#Naming Patterns]
- **State management**: TanStack Query v5 for server state [Source: architecture.md#Decision 3]

### Previous Story Learnings (Story 4.1)
- Order creation with transaction wrapping works reliably (Prisma `$transaction`)
- First-order coupon check done INSIDE transaction to prevent TOCTOU race
- Fire-and-forget pattern for push notifications (`.catch(err => logger.error(…))`)
- Server-side price recalculation — NEVER trust client amounts
- `useCreateOrder` hook handles mutation → cart clear → navigation
- Payment method already stored as string in `orders.payment_method`

### COD-Specific Patterns
- COD is the DEFAULT payment method (Noon pattern — COD prominence) [Source: ux-design-specification.md]
- Cash amount must be clearly visible to customer pre-delivery (prepare exact amount) [Source: epics.md#Story 4.2]
- Cash reconciliation: record collected amount even if it differs from due amount [Source: epics.md#Story 4.2]
- Driver delivery confirmation is the payment confirmation for COD — no electronic step needed [Source: epics.md#Story 4.2]

### Key File Paths
- Prisma schema: `backend/api/prisma/schema.prisma`
- Orders service: `backend/api/src/modules/orders/orders.service.ts`
- Orders controller: `backend/api/src/modules/orders/orders.controller.ts`
- Create order DTO: `backend/api/src/modules/orders/dto/create-order.dto.ts`
- Shared types: `packages/shared-types/src/`
- API client: `packages/api-client/src/index.ts`
- Customer checkout: `apps/customer/app/(home)/checkout.tsx`
- Order confirmation: `apps/customer/app/(home)/order-confirmation.tsx`
- Customer hooks: `apps/customer/hooks/`
- Driver app (placeholder): `apps/driver/app/(home)/index.tsx`

### References
- [Source: epics.md#Story 4.2] — Cash on Delivery Payment acceptance criteria
- [Source: architecture.md#Decision 1] — Order lifecycle, state-based with audit history
- [Source: architecture.md#Naming Patterns] — REST API endpoint conventions
- [Source: architecture.md#Format Patterns] — API response/error patterns
- [Source: ux-design-specification.md] — COD as first-class payment, Noon pattern
- [Source: 4-1-checkout-flow] — Previous story: checkout flow, order creation foundation

## Dev Agent Record

### Agent Model Used
Claude Opus 4.6

### Debug Log References
- 19/19 unit tests passed (confirmCashDelivery: 9, getOrderDetail: 6, createOrder COD: 4)
- DB not running locally — migration SQL created manually

### Code Review Notes
- Fixed stale test: "should set paymentStatus null for non-COD orders" → renamed to "should set paymentStatus pending_payment for digital payment orders (Story 4.3 update)" — Story 4.3 correctly updated createOrder to set `pending_payment` for vodafone_cash/instapay; Story 4.2 test reflected the OLD expectation of `null`.
- Fixed missing color tokens in `@hamama/ui` palette: added `terracottaGold`, `outline`, `surfaceVariant` to `HamamaColorPalette` interface + all three palette objects (light, dark, highContrast). These were used in order-confirmation.tsx, order/[id].tsx, checkout.tsx and other screens but not defined in the type.
- All 20 unit tests pass (9 confirmCashDelivery + 6 getOrderDetail + 4 createOrder COD + 1 updated non-COD test).
- No TypeScript errors in Story 4.2 specific files (orders.service.ts lines 552-760, order-confirmation.tsx, order/[id].tsx, useOrderDetail.ts, cod.types.ts).

### Change Log (Review Phase)
- `backend/api/src/modules/orders/__tests__/confirm-cash-delivery.service.spec.ts` — UPDATED: Fixed stale test expectation for non-COD paymentStatus (null → pending_payment per Story 4.3 changes)
- `packages/ui/src/theme/colors.ts` — UPDATED: Added terracottaGold, outline, surfaceVariant to HamamaColorPalette interface + lightColors + darkColors
- `packages/ui/src/theme/highContrastColors.ts` — UPDATED: Added terracottaGold, outline, surfaceVariant to highContrastColors
- Most code was pre-existing from prior partial implementation
- Added missing COD styles (codBanner, codIcon, codText) to order-confirmation.tsx
- Created order detail screen with COD badge (surfaceVariant bg)
- Created useOrderDetail TanStack Query hook
- Added ORDER_KEYS.detail to query-keys.ts
- Created migration SQL for COD fields

### Change Log
- `backend/api/prisma/schema.prisma` — COD fields already present (paymentStatus, cashCollectedAmount, cashCollectedAt, cashCollectedByDriverId)
- `backend/api/prisma/migrations/20260414200000_add_cod_fields/migration.sql` — NEW: migration SQL
- `packages/shared-types/src/cod.types.ts` — Already present (PaymentStatus, CashCollectionInfo, ConfirmCashDeliveryRequest/Response)
- `packages/shared-types/src/order-detail.types.ts` — Already present (OrderDetailItem, OrderDetailResponse)
- `packages/shared-types/src/checkout.types.ts` — Already present (cashAmountDue in CreateOrderResponse)
- `packages/shared-types/src/index.ts` — Already present (COD + order-detail exports)
- `backend/api/src/modules/orders/orders.service.ts` — Already present (createOrder COD, confirmCashDelivery, getOrderDetail)
- `backend/api/src/modules/orders/orders.controller.ts` — Already present (POST confirm-cash-delivery, GET orders/:orderId)
- `backend/api/src/modules/orders/dto/confirm-cash-delivery.dto.ts` — Already present
- `backend/api/src/modules/orders/__tests__/confirm-cash-delivery.service.spec.ts` — Already present (19 tests)
- `packages/api-client/src/index.ts` — Already present (getOrderDetail, confirmCashDelivery)
- `apps/customer/app/(home)/order-confirmation.tsx` — MODIFIED: added missing codBanner/codIcon/codText styles
- `apps/customer/app/(home)/order/[id].tsx` — NEW: order detail/tracking screen with COD badge
- `apps/customer/hooks/useOrderDetail.ts` — NEW: TanStack Query hook for order detail
- `apps/customer/constants/query-keys.ts` — MODIFIED: added ORDER_KEYS.detail

### File List
