# Story 4.1: Checkout Flow — Location Confirm & Payment Selection

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->
<!-- This is the FIRST story in Epic 4: Order Placement, Payment & Real-Time Tracking -->

## Story

As a customer,
I want to confirm my delivery location and choose my payment method in 3 taps,
so that placing an order is fast and I always know exactly where it's going and what I'm paying.

## Acceptance Criteria

### AC1 — Checkout Flow 3-Step Structure (UX-DR22: single-field-per-screen)
**Given** a customer with items in their cart who taps "إتمام الطلب"
**When** the checkout flow begins
**Then** Step 1 (Location) shows the customer's active delivery address on a mini-map with a "صح ده مكانك؟" one-tap confirm button
**And** below the map, the saved address label (e.g., "المنزل") and neighborhood name are displayed
**And** a "تغيير العنوان" link allows switching to a different saved address or the GPSLocationPicker
**And** Step 2 (Payment) shows three payment methods: كاش عند الاستلام · فودافون كاش · إنستاباي
**And** "كاش عند الاستلام" (COD) is pre-selected as the default payment method (Noon pattern — COD prominence)
**And** Step 3 (Confirm) shows a full order summary: item list grouped by merchant, merchant subtotals, unified delivery fee, grand total, and a "تأكيد الطلب" primary CTA
**And** the entire flow follows single-field-per-screen pattern (3 screens: location → payment → confirm)

### AC2 — Order Submission & Confirmation
**Given** the customer taps "تأكيد الطلب" on Step 3
**When** the order is submitted via `POST /api/v1/orders`
**Then** the request body includes: `items[]` (productId, merchantId, quantity, unitPrice), `deliveryAddressId`, `paymentMethod`, `neighborhoodId`
**And** the backend creates an order with `status: 'pending'` and assigns `neighborhood_id` from the customer's address
**And** a record is inserted into `order_status_history` with `from_status: null, to_status: 'pending'`
**And** the backend returns `{ data: { orderId, status, estimatedDeliveryMinutes: { min, max } } }`
**And** the customer sees an animated confirmation screen: "طلبك اتبعت! 🎉" with estimated delivery time range (e.g., "٢٠–٣٥ دقيقة")
**And** the cart is cleared via `useCartStore.clear()` after successful order creation

### AC3 — Push Notification on Order Confirmation (FR-04.5)
**Given** a successful order creation
**When** the backend processes the order
**Then** a push notification is sent to the customer within 10 seconds (NFR-01.2)
**And** the notification body includes: "تم تأكيد طلبك — التوصيل المتوقع ٢٠–٣٥ دقيقة"
**And** tapping the notification navigates to the order tracking screen `/(home)/order/[id]` (placeholder for Story 4.5)

### AC4 — First-Order Coupon Auto-Apply (FR-04.6)
**Given** the customer is placing their FIRST order ever (`total_orders_count === 0`)
**When** the checkout Step 3 order summary renders
**Then** a first-order coupon is automatically applied (free delivery: delivery fee = 0 EGP)
**And** the coupon is visually highlighted: "🎁 أول طلب — التوصيل مجاناً!"
**And** the grand total reflects the discount (items total + 0 delivery fee)
**And** the backend validates first-order eligibility server-side — never trust client-only check

### AC5 — Failed Delivery Policy Display (FR-04.8)
**Given** the Step 3 order summary screen renders
**When** the customer is about to confirm
**Then** a brief failed delivery policy statement is visible below the total: "لو الأوردر مش اتسلّم — مش هتتحاسب وهنرجعلك فلوسك"
**And** the policy text uses `bodyMedium` typography with `textSecondary` color — visible but not dominant

### AC6 — Delivery Fee Display (FR-04.4)
**Given** any step in the checkout flow
**When** the customer reviews pricing
**Then** a single unified delivery fee is shown (currently 15 EGP flat — from `DELIVERY_FEE_EGP` constant)
**And** the delivery fee is visible on the Step 3 summary — never hidden
**And** delivery fee is charged regardless of how many merchants are in the cart (FR-04.4)

### AC7 — Address Selection & Change
**Given** the customer has multiple saved addresses
**When** they reach Step 1 (Location)
**Then** the most recently used / default address is pre-selected
**And** tapping "تغيير العنوان" shows a bottom sheet with all saved addresses for one-tap selection
**And** selecting a different address updates the mini-map and delivery location immediately

**Given** the customer has no saved addresses
**When** they reach Step 1
**Then** the GPSLocationPicker opens automatically for them to confirm or set their location
**And** after confirming, the address is saved and checkout proceeds

### AC8 — Payment Method Selection (COD-First)
**Given** the customer is on Step 2 (Payment)
**When** the payment options render
**Then** three options are displayed as large selectable cards (min 48dp tap target):
  - كاش عند الاستلام (Cash on Delivery) — pre-selected, with a cash icon
  - فودافون كاش (Vodafone Cash) — with Vodafone logo
  - إنستاباي (InstaPay) — with InstaPay logo
**And** selecting a payment method highlights it with Terracotta Gold border
**And** the selection is stored temporarily until order confirmation

**Note:** For Story 4.1, selecting Vodafone Cash or InstaPay stores the selection BUT the actual digital payment processing is deferred to Story 4.3. For this story, all payment methods create an order with `payment_method` set, but only COD orders complete immediately. Digital payment orders are created with `payment_status: 'pending_payment'` and handled in Story 4.3.

### AC9 — Order Summary Accuracy (Step 3)
**Given** the customer is on Step 3 (Confirm)
**When** the summary renders
**Then** items are grouped by merchant (same layout as `MultiShopCartSummary`)
**And** each merchant section shows: shop name, items with quantity × unit price
**And** merchant subtotals are shown per section
**And** unified delivery fee is shown (or "مجاناً" if first-order coupon applied)
**And** grand total is shown in `titleLarge` bold typography
**And** the "تأكيد الطلب" CTA is full-width at the bottom, Terracotta Gold filled button
**And** a two-tap pattern is enforced: the CTA navigates to Step 3, then confirm button submits — not one-tap from cart

### AC10 — Network Error Handling
**Given** the customer taps "تأكيد الطلب"
**When** the network request fails
**Then** the button loading spinner stops
**And** an error inline banner shows: "فشل إرسال الطلب — جرّب تاني"
**And** the customer can retry without re-entering location or payment selection (state preserved)
**And** the error is reported to Sentry with full context (cart items, address, payment method)

### AC11 — Cart Validation Before Checkout Start
**Given** the customer taps "إتمام الطلب" from the cart screen
**When** the checkout flow initiates
**Then** the existing `useCartValidation` hook runs first (created in Story 3.6)
**And** if any items are now unavailable, the customer is returned to the cart screen with unavailable items highlighted
**And** checkout only proceeds when all cart items are validated as available

### AC12 — Checkout Button Disabled States
**Given** the customer is on any checkout step
**When** the continue/confirm button is evaluated
**Then** Step 1 button is disabled if no delivery address is confirmed
**And** Step 2 button is disabled if no payment method is selected
**And** Step 3 "تأكيد الطلب" shows a loading spinner during submission and is disabled to prevent double-submit

## Tasks / Subtasks

### Task 1 — Shared Types: Add Checkout & Order Creation Types (AC: 2, 4)
- [x] 1.1 Create `packages/shared-types/src/checkout.types.ts`:
  ```typescript
  import type { PaymentMethod } from './payment.types'

  export interface CreateOrderRequest {
    items: CreateOrderItem[]
    deliveryAddressId: string
    paymentMethod: PaymentMethod
    neighborhoodId: string
  }

  export interface CreateOrderItem {
    productId: string
    merchantId: string
    quantity: number
    unitPrice: number
  }

  export interface CreateOrderResponse {
    orderId: string
    status: 'pending'
    paymentMethod: PaymentMethod
    totalAmount: number
    deliveryFee: number
    estimatedDeliveryMinutes: {
      min: number
      max: number
    }
    firstOrderCouponApplied: boolean
  }
  ```
- [x] 1.2 Export new types from `packages/shared-types/src/index.ts`:
  ```typescript
  // Checkout — Story 4.1
  export type { CreateOrderRequest, CreateOrderItem, CreateOrderResponse } from './checkout.types'
  ```

### Task 2 — Backend: Create Order Endpoint (AC: 2, 3, 4, 5, 6)
- [x] 2.1 Create `backend/api/src/modules/orders/dto/create-order.dto.ts`:
  ```typescript
  import { IsArray, IsUUID, IsString, IsNumber, IsPositive, ValidateNested, ArrayMinSize } from 'class-validator'
  import { Type } from 'class-transformer'

  class CreateOrderItemDto {
    @IsUUID()
    productId: string

    @IsUUID()
    merchantId: string

    @IsNumber()
    @IsPositive()
    quantity: number

    @IsNumber()
    @IsPositive()
    unitPrice: number
  }

  export class CreateOrderDto {
    @IsArray()
    @ArrayMinSize(1)
    @ValidateNested({ each: true })
    @Type(() => CreateOrderItemDto)
    items: CreateOrderItemDto[]

    @IsUUID()
    deliveryAddressId: string

    @IsString()
    paymentMethod: 'cash_on_delivery' | 'vodafone_cash' | 'instapay'

    @IsUUID()
    neighborhoodId: string
  }
  ```
- [x] 2.2 Add `createOrder` to `backend/api/src/modules/orders/orders.service.ts`:
  ```typescript
  async createOrder(dto: CreateOrderDto, customerId: string): Promise<CreateOrderResponse> {
    // 1. Validate delivery address belongs to customer
    //    WHERE id = dto.deliveryAddressId AND customer_id = customerId
    //
    // 2. Validate all items still available and in correct neighborhood
    //    For each item: product.is_available = true AND merchant.is_active = true
    //    AND product.neighborhood_id = dto.neighborhoodId
    //
    // 3. Verify merchant count ≤ 3 (MAX_MERCHANTS)
    //
    // 4. Calculate totals server-side (never trust client amounts):
    //    - itemsTotal = SUM(quantity × unitPrice) from DB product prices
    //    - deliveryFee = DELIVERY_FEE_EGP (15.0)
    //    - firstOrderCoupon: Check customer's total_orders_count === 0
    //      If first order → deliveryFee = 0
    //    - totalAmount = itemsTotal + deliveryFee
    //
    // 5. Create order in transaction:
    //    a. INSERT INTO orders (customer_id, neighborhood_id, status='pending',
    //       payment_method, total_amount, delivery_address_id, delivery_fee)
    //    b. INSERT INTO order_items (order_id, product_id, merchant_id, quantity,
    //       unit_price, product_name)
    //    c. INSERT INTO order_status_history (order_id, from_status=null, to_status='pending',
    //       changed_by=customerId)
    //
    // 6. Fire push notification (async — don't block response):
    //    notificationsService.sendOrderConfirmation(customerId, orderId, eta)
    //
    // 7. Return CreateOrderResponse with orderId, status, eta, coupon info
  }
  ```
  **CRITICAL**: Server-side price validation — recalculate `unitPrice` from DB, don't trust client values.
  **CRITICAL**: Wrap order + items + status_history in a single Prisma transaction.
  **CRITICAL**: `neighborhood_id` must be present on the order — multi-tenancy enforced.

- [x] 2.3 Add the endpoint to `backend/api/src/modules/orders/orders.controller.ts`:
  ```typescript
  @Post('orders')
  @UseGuards(CustomerGuard)
  async createOrder(
    @Body() dto: CreateOrderDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const data = await this.ordersService.createOrder(dto, req.user.uid)
    return { data }
  }
  ```
- [x] 2.4 Create `backend/api/src/modules/orders/__tests__/create-order.service.spec.ts`:
  - Test: valid order creation → returns orderId, status 'pending', eta range
  - Test: first-order coupon → delivery fee = 0, `firstOrderCouponApplied: true`
  - Test: returning customer → delivery fee = 15 EGP, `firstOrderCouponApplied: false`
  - Test: invalid delivery address (not owned) → throws `BadRequestException`
  - Test: unavailable product → throws `BadRequestException` with product details
  - Test: inactive merchant → throws `BadRequestException`
  - Test: merchant count > 3 → throws `BadRequestException`
  - Test: neighborhood mismatch → throws `BadRequestException`
  - Test: order_status_history record created with null → 'pending'
  - Test: server-side price recalculation (client sends wrong price → server uses DB price)
  - Test: concurrent double-submit prevention (same items in rapid succession)

### Task 3 — Backend: First-Order Coupon Eligibility Check (AC: 4)
- [x] 3.1 Add method to `orders.service.ts`:
  ```typescript
  private async isFirstOrder(customerId: string): Promise<boolean> {
    const count = await this.prisma.order.count({
      where: {
        customerId,
        status: { not: 'cancelled' },
      },
    })
    return count === 0
  }
  ```
- [x] 3.2 Add unit test for first-order check:
  - Test: no previous orders → returns true
  - Test: has cancelled orders only → returns true (cancelled don't count)
  - Test: has one delivered order → returns false

### Task 4 — Backend: Push Notification for Order Confirmation (AC: 3)
- [x] 4.1 Add to `backend/api/src/modules/notifications/` (extend existing module):
  ```typescript
  async sendOrderConfirmation(
    customerId: string,
    orderId: string,
    etaMinutes: { min: number; max: number },
  ): Promise<void> {
    // Use Expo Push SDK to send notification
    // Title: "تم تأكيد طلبك"
    // Body: `التوصيل المتوقع ${etaMinutes.min}–${etaMinutes.max} دقيقة`
    // Data: { orderId, screen: 'order-tracking' }
  }
  ```
  **NOTE**: If notifications module doesn't have the push implementation yet, create a stub that logs and returns. Full push implementation may be from Story 1.5.
- [x] 4.2 Call notification asynchronously from `createOrder` (fire-and-forget, don't block response):
  ```typescript
  // After order creation transaction succeeds:
  this.notificationsService.sendOrderConfirmation(customerId, order.id, eta)
    .catch(err => this.logger.error('Push notification failed', err))
  ```

### Task 5 — API Client: Add Create Order Function (AC: 2)
- [x] 5.1 Add to `packages/api-client/src/index.ts`:
  ```typescript
  // ─── Checkout Endpoints — Story 4.1 ──────────────────────────────────────

  import type { CreateOrderRequest, CreateOrderResponse } from '@hamama/shared-types'

  /**
   * Create a new order from the customer's cart.
   * Story 4.1 AC2.
   */
  export async function createOrder(
    idToken: string,
    payload: CreateOrderRequest,
  ): Promise<CreateOrderResponse> {
    return postAuthenticatedWithBody<CreateOrderResponse>(
      '/orders',
      idToken,
      payload,
    )
  }
  ```
- [x] 5.2 Add `ORDER_KEYS.create` to `apps/customer/constants/query-keys.ts` (if mutation invalidation needed):
  ```typescript
  // Add to existing ORDER_KEYS:
  create: ['orders', 'create'] as const,
  ```

### Task 6 — Customer App: Checkout Screen — Step 1: Location Confirm (AC: 1, 7)
- [x] 6.1 Create `apps/customer/app/(home)/checkout.tsx`:
  - 3-step flow managed by local state (`step: 1 | 2 | 3`)
  - Step 1: Location confirmation
    - Render mini-map (static map image from Google Static Maps API or `MapView` lite mode)
    - Show active address label + neighborhood name below the map
    - "صح ده مكانك؟" Terracotta Gold filled button → advances to Step 2
    - "تغيير العنوان" text button → opens `AddressSelectionSheet`
  - Use `useQuery` to fetch customer's saved addresses from existing `GET /api/v1/customers/me/addresses` endpoint
  - Pre-select the default address (`isDefault: true`) or most recently used
  - If no addresses: auto-redirect to GPSLocationPicker screen

- [x] 6.2 Create `apps/customer/components/AddressSelectionSheet.tsx`:
  - Bottom sheet (React Native Modal or `@gorhom/bottom-sheet` if already installed)
  - List of saved addresses with label + neighborhood name
  - One-tap selection updates the selected address in checkout state
  - "إضافة عنوان جديد" link at the bottom → navigates to `/(profile)/add-address`

### Task 7 — Customer App: Checkout Screen — Step 2: Payment Selection (AC: 8)
- [x] 7.1 Add Step 2 to `checkout.tsx`:
  - Three payment option cards, vertically stacked
  - Each card: icon/logo + Arabic label + radio-style selection indicator
  - COD pre-selected by default
  - Selected card highlighted with Terracotta Gold border + light fill
  - Min 48dp tap targets on all cards (NFR-05.3)
  - RTL layout throughout (NFR-05.4)
  - "التالي" button → advances to Step 3

### Task 8 — Customer App: Checkout Screen — Step 3: Order Summary & Confirm (AC: 2, 4, 5, 6, 9, 10, 12)
- [x] 8.1 Add Step 3 to `checkout.tsx`:
  - Reuse `MultiShopCartSummary` component (read-only mode, no +/- controls)
  - Show delivery fee line: "التوصيل: ١٥.٠٠ ج.م" (or "مجاناً 🎁" if first-order coupon)
  - Show grand total in `titleLarge` bold
  - First-order coupon banner: "🎁 أول طلب — التوصيل مجاناً!" (conditionally rendered)
  - Failed delivery policy text below total (AC5)
  - "تأكيد الطلب" full-width Terracotta Gold button with loading state
  - Confirm button disabled during submission to prevent double-submit

- [x] 8.2 Create `apps/customer/hooks/useCreateOrder.ts`:
  - Uses TanStack Query `useMutation`
  - Calls `createOrder()` from `@hamama/api-client`
  - Gets `idToken` from Firebase auth
  - On success:
    1. `useCartStore.clear()` — clear the cart
    2. Navigate to order confirmation / tracking screen
    3. Invalidate relevant query caches (`ORDER_KEYS.all`)
  - On error:
    1. `Sentry.captureException(error)`
    2. Show inline error banner (AC10)
  - Returns `{ mutate, isPending, error }`

- [x] 8.3 Create `apps/customer/hooks/useFirstOrderEligibility.ts`:
  - Uses `useQuery` to check `GET /api/v1/customers/me/first-order-eligible`
  - Returns `{ isFirstOrder: boolean, isLoading: boolean }`
  - Used to show/hide the first-order coupon banner in Step 3

### Task 9 — Backend: First-Order Eligibility Endpoint (AC: 4)
- [x] 9.1 Add to `customers` controller or `orders` controller:
  ```typescript
  @Get('customers/me/first-order-eligible')
  @UseGuards(CustomerGuard)
  async checkFirstOrderEligible(@Req() req: AuthenticatedRequest) {
    const isFirstOrder = await this.ordersService.isFirstOrder(req.user.uid)
    return { data: { eligible: isFirstOrder } }
  }
  ```
- [x] 9.2 Add test: endpoint returns `{ data: { eligible: true } }` for new customer, `false` for returning customer

### Task 10 — Customer App: Order Confirmation Screen (AC: 2)
- [x] 10.1 Create `apps/customer/app/(home)/order-confirmation.tsx`:
  - Animated confirmation: "طلبك اتبعت! 🎉" (use Lottie animation from `@hamama/ui` assets if available, or simple animated View)
  - Show delivery ETA range: "التوصيل خلال ٢٠–٣٥ دقيقة"
  - Show order number
  - "تتبع الطلب" button → navigates to `/(home)/order/[id]` (placeholder screen until Story 4.5)
  - "الرئيسية" button → navigates back to Home
  - Auto-navigate to tracking after 5 seconds (optional UX enhancement)

### Task 11 — Customer App: Cart Validation Integration (AC: 11)
- [x] 11.1 Update `apps/customer/app/(home)/cart.tsx`:
  - The existing `handleCheckout` already calls `validateAsync()` before navigating to checkout
  - Verify the navigation target is `/(home)/checkout`
  - No change needed if already correct (current code shows `router.push('/(home)/checkout' as never)` ← already pointing correctly)

### Task 12 — E2E Tests: Order Creation Flow (AC: 2, 4, 10)
- [x] 12.1 Create `backend/api/test/story-4-1-checkout.e2e-spec.ts`:
  - Test: POST /api/v1/orders with valid payload → 201, returns orderId + status 'pending'
  - Test: POST /api/v1/orders without auth → 401
  - Test: POST /api/v1/orders with wrong neighborhood_id → 400
  - Test: POST /api/v1/orders with unavailable product → 400
  - Test: POST /api/v1/orders with inactive merchant → 400
  - Test: POST /api/v1/orders first order → delivery fee = 0
  - Test: POST /api/v1/orders returning customer → delivery fee = 15
  - Test: GET /api/v1/customers/me/first-order-eligible → { eligible: true/false }
  - Test: Verify order_status_history row created

## Dev Notes

### Architecture Context
- **Order State Machine**: Orders start as `pending` → merchant accepts → `accepted` → etc. This story only handles `pending` creation. Status transitions handled by later stories (4.4, 4.5, Epic 5).
- **Payment Processing**: This story creates orders with `payment_method` set. For COD, the order is created immediately. For digital payments (Vodafone Cash, InstaPay), the payment flow is deferred to **Story 4.3** which handles Paymob integration. In this story, all payment methods create the order with `status: 'pending'`.
- **Socket.IO**: Order creation should emit `merchant:new_order` event to notify merchants. This event emission is handled by the orders module gateway. If the gateway doesn't exist yet, create a stub — full implementation in **Story 5.3** (merchant audio alert + lock-screen acceptance).
- **Notification**: The push notification on order confirmation uses Expo Push. If the notification module is a stub from Story 1.5, call it anyway — it should gracefully handle not-yet-configured push tokens.

### Existing Code to Reuse (DO NOT RECREATE)
- `useCartStore` — `stores/cart.store.ts`: Cart items, totals, `grandTotal`, `deliveryFee`, `DELIVERY_FEE_EGP`, `clear()`. **Already has everything needed for checkout summary.**
- `MultiShopCartSummary` — `components/MultiShopCartSummary.tsx`: Renders cart items grouped by merchant. **Reuse in read-only mode for Step 3 order summary.**
- `useCartValidation` — `hooks/useCartValidation.ts`: Validates cart items availability before proceeding. **Already called in cart.tsx before checkout navigation.**
- `CustomerAddress` type — `@hamama/shared-types`: Has `id`, `lat`, `lng`, `label`, `isDefault`, `neighborhoodId`.
- `PaymentMethod` type — `@hamama/shared-types`: `'cash_on_delivery' | 'vodafone_cash' | 'instapay'`.
- `OrderStatus`, `Order`, `OrderItem` types — `@hamama/shared-types`: All exist and must be imported, never redefined.
- `ORDER_KEYS` — `apps/customer/constants/query-keys.ts`: Use for React Query cache keys.
- `lightColors`, `spacing` — `@hamama/ui`: Design tokens, already used across all screens.
- Existing address screens in `(profile)/addresses.tsx` and `(profile)/add-address.tsx`.

### Key Patterns to Follow
- **API response**: Always `{ data: T }` wrapper — never raw objects.
- **API error**: Always `{ statusCode, message, code, timestamp }` structure.
- **Guards**: `@UseGuards(CustomerGuard)` at controller level. Never at method level.
- **Zustand for cart, React Query for server state**: Cart totals come from `useCartStore`. Order data comes from React Query. Never mix.
- **Form pattern**: Single-field-per-screen (UX-DR22). The 3 checkout steps are 3 screens within one route using local step state.
- **Loading**: Skeleton screens for content loading, spinner only for button loading (UX-DR21).
- **RTL**: All layouts RTL-native. Tajawal font throughout (NFR-05.1, NFR-05.4).
- **Accessibility**: Min 48dp touch targets, semantic labels in Arabic, `accessibilityRole` props.
- **Error to Sentry**: `Sentry.captureException(error)` before showing user message.
- **Multi-tenancy enforcement**: `neighborhood_id` on every DB query and new record.
- **DB price validation**: NEVER trust client-sent prices. Recalculate from DB.

### Database Schema (Existing — from Story 1.2)
```sql
-- orders table (exists)
CREATE TABLE orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  status order_status NOT NULL DEFAULT 'pending',
  customer_id UUID NOT NULL,
  driver_id UUID,
  neighborhood_id UUID NOT NULL,
  payment_method VARCHAR(20) NOT NULL,
  total_amount DECIMAL(10,2) NOT NULL,
  delivery_fee DECIMAL(10,2) NOT NULL DEFAULT 15.00,
  delivery_address_id UUID,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- order_items table (exists)
CREATE TABLE order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id),
  product_id UUID NOT NULL,
  merchant_id UUID NOT NULL,
  quantity INTEGER NOT NULL,
  unit_price DECIMAL(10,2) NOT NULL,
  product_name VARCHAR(255) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- order_status_history table (exists)
CREATE TABLE order_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id),
  from_status order_status,
  to_status order_status NOT NULL,
  changed_by UUID NOT NULL,
  changed_at TIMESTAMPTZ DEFAULT NOW()
);
```
**NOTE**: If `delivery_fee` and `delivery_address_id` columns don't exist yet on the `orders` table, add them via Prisma migration:
```
npx prisma migrate dev --name add-delivery-fee-and-address-to-orders
```

### File Locations (New Files)
| File | Purpose |
|------|---------|
| `packages/shared-types/src/checkout.types.ts` | CreateOrderRequest/Response types |
| `backend/api/src/modules/orders/dto/create-order.dto.ts` | NestJS validation DTO |
| `apps/customer/app/(home)/checkout.tsx` | 3-step checkout screen |
| `apps/customer/app/(home)/order-confirmation.tsx` | Animated order success screen |
| `apps/customer/components/AddressSelectionSheet.tsx` | Bottom sheet for address picker |
| `apps/customer/hooks/useCreateOrder.ts` | TanStack mutation for order creation |
| `apps/customer/hooks/useFirstOrderEligibility.ts` | Query for first-order coupon check |
| `backend/api/test/story-4-1-checkout.e2e-spec.ts` | E2E tests |

### File Locations (Modified Files)
| File | Change |
|------|--------|
| `packages/shared-types/src/index.ts` | Export checkout types |
| `backend/api/src/modules/orders/orders.controller.ts` | Add POST /orders endpoint + GET first-order-eligible |
| `backend/api/src/modules/orders/orders.service.ts` | Add createOrder + isFirstOrder methods |
| `packages/api-client/src/index.ts` | Add createOrder API function |
| `apps/customer/constants/query-keys.ts` | Add ORDER_KEYS.create |

### Project Structure Notes

- Checkout screen placed at `apps/customer/app/(home)/checkout.tsx` — matches architecture doc's `checkout.tsx` location under `app/`.
- Order confirmation is a separate screen `order-confirmation.tsx` because it represents a distinct UX moment (delight animation), not part of the stepped checkout flow.
- No new NestJS module needed — extends existing `orders` module.
- `AddressSelectionSheet` is a customer-app-specific component (not shared `@hamama/ui`) since only the customer app needs address selection.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 4.1] — Full acceptance criteria and FR mapping
- [Source: _bmad-output/planning-artifacts/prd.md#FR-04] — FR-04.1 through FR-04.8 (Order Placement & Payment)
- [Source: _bmad-output/planning-artifacts/architecture.md#Decision 1] — Order state machine, status history
- [Source: _bmad-output/planning-artifacts/architecture.md#Implementation Patterns] — API response/error patterns, naming conventions
- [Source: _bmad-output/planning-artifacts/architecture.md#Project Structure] — checkout.tsx location, module structure
- [Source: _bmad-output/planning-artifacts/ux-design-specification.md#Form Patterns] — Single-field-per-screen: Checkout = 3 screens
- [Source: _bmad-output/planning-artifacts/ux-design-specification.md#Journey 1] — Customer multi-shop order happy path flow
- [Source: _bmad-output/planning-artifacts/ux-design-specification.md#Anti-Patterns] — COD prominence, never hide delivery fee
- [Source: _bmad-output/planning-artifacts/ux-design-specification.md#Confirmation Pattern] — Two-tap for order placement
- [Source: _bmad-output/implementation-artifacts/3-6-multi-merchant-cart-management.md] — Cart store, MultiShopCartSummary, useCartValidation
- [Source: _bmad-output/implementation-artifacts/3-7-one-tap-reorder-from-order-history.md] — Orders service/controller patterns, Prisma query patterns

## Dev Agent Record

### Agent Model Used

{{agent_model_name_version}}

### Debug Log References

### Completion Notes List

### File List
