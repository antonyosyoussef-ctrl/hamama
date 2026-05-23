# Story 4.4: Order Cancellation Before Merchant Acceptance

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a customer,
I want to cancel my order before any merchant has accepted it,
so that I can fix a mistake without being charged.

## Acceptance Criteria

1. **[Cancel button — pending status]** Given a customer views the Order Detail / Tracking screen for an order with `status: 'pending'`, a visible "إلغاء الطلب" button is rendered using the **Destructive** button style (Filled Warm Red `#C0392B` per UX spec). The button carries `accessibilityLabel="إلغاء الطلب"`.

2. **[Two-tap confirmation dialog]** When the customer taps "إلغاء الطلب", a modal dialog appears with title "عايز تلغي الطلب؟" and two actions: (a) Confirm — Destructive style, label "إلغاء الطلب" and (b) Dismiss — Tertiary style, label "لأ، رجّع". No cancellation occurs until the customer taps Confirm.

3. **[Backend cancel — ownership + status guard]** `POST /api/v1/orders/:orderId/cancel` (Customer-authenticated, no request body) validates that the order belongs to the authenticated customer (returns 404 if not), validates `status === 'pending'` (returns 409 with code `ORDER_NOT_CANCELLABLE` if not), then atomically sets `status` to `'cancelled'` and creates an `order_status_history` record `{ fromStatus: 'pending', toStatus: 'cancelled', changedBy: customerId }`.

4. **[No charge — COD]** For Cash on Delivery orders (`paymentMethod: 'cash_on_delivery'`), the cancellation sets `paymentStatus` to `'cancelled'`. No Paymob call is made — no money was ever collected.

5. **[Pre-auth release — digital payments]** For digital payment orders (`paymentMethod: 'vodafone_cash' | 'instapay'`) where `paymentStatus === 'pending_payment'`, the cancellation sets `paymentStatus` to `'refund_pending'` and logs a structured warning so operations can process the Paymob void manually. If `paymentStatus` is already `'paid'`, the same `'refund_pending'` path applies. Note: Paymob programmatic void API integration is MVP deferred (see Dev Notes).

6. **[UI update after cancellation]** After a successful cancel API call, the TanStack Query cache entry `ORDER_KEYS.detail(orderId)` is invalidated, causing the screen to re-fetch. The UI displays `STATUS_LABELS['cancelled']` = `'ملغي'` and the cancel button is removed.

7. **[Cancel disabled — post-acceptance]** When `status` is `'accepted'`, `'preparing'`, `'ready'`, `'picked_up'`, or `'delivered'`, the "إلغاء الطلب" button is replaced with a disabled text: "مش ممكن تلغي — التاجر قبل الأوردر بالفعل" and a **Tertiary** "تواصل مع الدعم" button that opens the system's support contact (e.g., `Linking.openURL('tel:+20XXXXXXXXXX')`). No API call is made client-side when the order is in these states.

## Tasks / Subtasks

- [ ] **Task 1 — shared-types: Add `CancelOrderResponse`** (AC: 3, 6)
  - [ ] 1.1 In `packages/shared-types/src/order.types.ts`, add:
    ```ts
    export interface CancelOrderResponse {
      orderId: string
      status: 'cancelled'
    }
    ```
  - [ ] 1.2 Export `CancelOrderResponse` from `packages/shared-types/src/index.ts`

- [ ] **Task 2 — Backend service: `cancelOrder()` method** (AC: 3, 4, 5)
  - [ ] 2.1 In `orders.service.ts`, add `import type { CancelOrderResponse } from '@hamama/shared-types'`
  - [ ] 2.2 Implement `async cancelOrder(orderId: string, customerId: string): Promise<CancelOrderResponse>` with:
    - Fetch order by `id` (select `id, status, customerId, paymentMethod, paymentStatus`)
    - If not found or `order.customerId !== customerId` → `NotFoundException({ message: 'Order not found', code: 'ORDER_NOT_FOUND' })`
    - If `order.status !== 'pending'` → `ConflictException({ message: 'Order cannot be cancelled', code: 'ORDER_NOT_CANCELLABLE' })`
    - Database transaction:
      - `prisma.order.update({ where: { id: orderId }, data: { status: 'cancelled', paymentStatus: paymentStatus } })`
      - `prisma.orderStatusHistory.create({ data: { orderId, fromStatus: 'pending', toStatus: 'cancelled', changedBy: customerId } })`
    - If digital payment: `this.logger.warn('Digital payment void required', { orderId, paymentMethod, paymentStatus })`
    - Return `{ orderId, status: 'cancelled' }`
  - [ ] 2.3 Import `ConflictException` from `@nestjs/common`

- [ ] **Task 3 — Backend controller: `POST /orders/:orderId/cancel`** (AC: 3)
  - [ ] 3.1 Add endpoint to `orders.controller.ts`:
    ```ts
    @Post('orders/:orderId/cancel')
    @UseGuards(CustomerGuard)
    async cancelOrder(
      @Param('orderId', ParseUUIDPipe) orderId: string,
      @Req() req: AuthenticatedRequest,
    ) {
      const data = await this.ordersService.cancelOrder(orderId, req.user.uid)
      return { data }
    }
    ```
  - [ ] 3.2 Update controller JSDoc header to document the new endpoint

- [ ] **Task 4 — Unit tests: `cancel-order.service.spec.ts`** (AC: 3, 4, 5)
  - [ ] 4.1 Create `backend/api/src/modules/orders/__tests__/cancel-order.service.spec.ts`
  - [ ] 4.2 Test: `status 'pending' + COD` → returns `{ orderId, status: 'cancelled' }`, `paymentStatus` = `'cancelled'`
  - [ ] 4.3 Test: `status 'pending' + digital pending_payment` → returns cancelled, `paymentStatus` = `'refund_pending'`, logger.warn called
  - [ ] 4.4 Test: `status !== 'pending'` (e.g., `'accepted'`) → throws `ConflictException` with code `ORDER_NOT_CANCELLABLE`
  - [ ] 4.5 Test: wrong owner (`customerId` mismatch) → throws `NotFoundException` with code `ORDER_NOT_FOUND`
  - [ ] 4.6 Test: order not found → throws `NotFoundException` with code `ORDER_NOT_FOUND`

- [ ] **Task 5 — API client: `cancelOrder()` function** (AC: 3, 6)
  - [ ] 5.1 In `packages/api-client/src/index.ts`, add under `// ─── Order Cancellation Endpoints — Story 4.4`:
    ```ts
    import type { CancelOrderResponse } from '@hamama/shared-types'

    export async function cancelOrder(
      idToken: string,
      orderId: string,
    ): Promise<CancelOrderResponse> {
      return postAuthenticated<CancelOrderResponse>(
        `/orders/${encodeURIComponent(orderId)}/cancel`,
        idToken,
      )
    }
    ```

- [ ] **Task 6 — Customer App hook: `useCancelOrder`** (AC: 3, 6)
  - [ ] 6.1 Create `apps/customer/hooks/useCancelOrder.ts`:
    ```ts
    import { useMutation, useQueryClient } from '@tanstack/react-query'
    import { getAuth } from 'firebase/auth'
    import { cancelOrder } from '@hamama/api-client'
    import { ORDER_KEYS } from '../constants/query-keys'

    export function useCancelOrder(orderId: string) {
      const queryClient = useQueryClient()
      return useMutation({
        mutationFn: async () => {
          const user = getAuth().currentUser
          if (!user) throw new Error('Not authenticated')
          const idToken = await user.getIdToken()
          return cancelOrder(idToken, orderId)
        },
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ORDER_KEYS.detail(orderId) })
        },
      })
    }
    ```

- [ ] **Task 7 — Customer App screen: cancel UI in `order/[id].tsx`** (AC: 1, 2, 6, 7)
  - [ ] 7.1 Import `useCancelOrder` hook, `Alert` from react-native, `useCancelOrder` in `order/[id].tsx`
  - [ ] 7.2 Add state: `const { mutate: doCancel, isPending: isCancelling } = useCancelOrder(id ?? '')`
  - [ ] 7.3 Implement `handleCancelTap()` — shows `Alert.alert('عايز تلغي الطلب؟', undefined, [{ text: 'لأ، رجّع', style: 'cancel' }, { text: 'إلغاء الطلب', style: 'destructive', onPress: () => doCancel() }])`
  - [ ] 7.4 Render Cancel button section below the status card:
    - If `order.status === 'pending'`: `<TouchableOpacity onPress={handleCancelTap} disabled={isCancelling} style={styles.cancelButton} accessibilityLabel="إلغاء الطلب">` with Warm Red background and text "إلغاء الطلب"
    - If status is `'accepted' | 'preparing' | 'ready' | 'picked_up'`: render disabled text "مش ممكن تلغي — التاجر قبل الأوردر بالفعل" + a support link button
    - If status is `'delivered' | 'cancelled'`: render nothing (order is terminal)
  - [ ] 7.5 Add `StyleSheet` entries: `cancelButton` (Warm Red fill, rounded, full-width), `cancelButtonText` (white, Tajawal-Bold), `cancelBlockedText` (textSecondary, Tajawal-Regular), `supportButton` (text-only Tertiary style)

## Dev Notes

### Architecture Patterns

- **Endpoint convention**: `POST /api/v1/orders/:orderId/cancel` — action endpoints use POST (not PATCH), matching existing patterns: `orders/:id/accept`, `orders/:id/pickup`, `orders/:id/deliver`. [Source: architecture.md — API Design Conventions, line 414]
- **Role guard**: `@UseGuards(CustomerGuard)` — customers only can cancel their own orders. Ownership is validated inside service (check `order.customerId === customerId`). [Source: orders.controller.ts pattern]
- **Transaction**: Wrap `order.update` + `orderStatusHistory.create` in `prisma.$transaction()` to prevent partial state — matching the `createOrder` transaction pattern. [Source: orders.service.ts lines ~310-360]
- **No N+1**: Single `prisma.order.findUnique` with only needed fields (`id, status, customerId, paymentMethod, paymentStatus`). No `include` needed.
- **ConflictException**: Use `@nestjs/common ConflictException` for "order already past pending" case (409 HTTP). The frontend can show a friendly error and refresh the order detail.
- **orderStatusHistory schema**: `{ orderId, fromStatus, toStatus, changedBy }` — `fromStatus` is nullable (first entry = `null`). For cancel: `fromStatus: 'pending'`, `toStatus: 'cancelled'`. [Source: architecture.md DB schema, lines ~270]

### Payment Cancellation — MVP Decision

- **COD (`cash_on_delivery`)**: No payment was collected. Set `paymentStatus: 'cancelled'`. No external API call needed.
- **Digital (`vodafone_cash` | `instapay`) in `pending_payment` state**: Paymob programmatic void is **deferred for MVP** (see `deferred-work.md`). The cancel endpoint should:
  1. Set `paymentStatus: 'refund_pending'` in the DB
  2. Emit a structured `logger.warn` with `{ orderId, paymentMethod, paymentStatus, customerId }` for operations team to process Paymob void manually via Paymob dashboard.
  3. Return success to the customer — the cancellation is logically effective immediately.
- **Digital in `paid` state**: Same `'refund_pending'` path with logger.warn. In practice this state means the Paymob webhook confirmed payment — a refund API call is needed in a future story.
- **Digital in `pending_payment`**: The Paymob order was created (via `initiatePayment`) but the customer may not have completed the OTP payment yet. In this case the pre-auth window is short; `'refund_pending'` + logger.warn is sufficient for MVP.

### paymentStatus Values (Existing from Story 4.2/4.3)

```
'pending_cash'     — COD, awaiting delivery
'pending_payment'  — Digital payment initiated, Paymob waiting
'paid'             — Digital payment confirmed via webhook
'failed'           — Paymob webhook failed
'cancelled'        — Order cancelled before payment was required
'refund_pending'   — Cancellation of a digital payment (manual void needed)
```

These values are stored in `order.paymentStatus` column in PostgreSQL. Verify the Prisma schema `paymentStatus` enum includes `'cancelled'` and `'refund_pending'` — add them if missing.

### UX Spec References

- **Two-tap for cancel**: "Cancel order | 2 taps (dialog) | Irreversible, financial impact" — `Alert.alert()` pattern is React Native native modal, matches the 2-tap requirement. [Source: ux-design-specification.md line 995]
- **Destructive button style**: "Destructive | Filled — Warm Red | Irreversible dangerous actions (cancel order, delete)" — Use `#C0392B` background. [Source: ux-design-specification.md — Button Hierarchy table]
- **Disabled cancel copy**: "مش ممكن تلغي — التاجر قبل الأوردر بالفعل" — directly from epics.md Story 4.4 AC2.
- **Support contact**: "a support contact option is offered for dispute resolution" — use `Linking.openURL` with a tel: URL. The actual support phone number should come from a config constant.

### Project Structure Notes

- **New files to create**:
  - `backend/api/src/modules/orders/__tests__/cancel-order.service.spec.ts`
  - `apps/customer/hooks/useCancelOrder.ts`
- **Files to modify**:
  - `packages/shared-types/src/order.types.ts` — add `CancelOrderResponse`
  - `packages/shared-types/src/index.ts` — export `CancelOrderResponse`
  - `packages/api-client/src/index.ts` — add `cancelOrder()` function
  - `backend/api/src/modules/orders/orders.controller.ts` — add cancel endpoint
  - `backend/api/src/modules/orders/orders.service.ts` — add `cancelOrder()` method
  - `apps/customer/app/(home)/order/[id].tsx` — add cancel UI
- **No new modules needed** — cancel fits inside the existing `OrdersModule`. No new NestJS module registration required.
- **Shared-types rebuild**: After modifying `packages/shared-types`, run `pnpm --filter @hamama/shared-types build` before running backend or api-client. The monorepo build order is: `shared-types` → everything else. [Source: architecture.md line 372]

### Potential Prisma Schema Gap

Verify `prisma/schema.prisma` `paymentStatus` field supports `'cancelled'` and `'refund_pending'` values. If using a Prisma `enum`, add entries and run `prisma migrate dev`. If using a `String` field, no migration needed. Check existing migration from Story 4.2.

### Testing Standards

- Unit tests only (no E2E for this story) — follow pattern of `cancel-order.service.spec.ts` similar to `confirm-cash-delivery.service.spec.ts`.
- Mock `PrismaService` and `FcmService` using `jest.fn()` — see existing test files.
- Test the service method directly (not the controller) for unit tests.
- Cover: happy path (COD + digital), rejection (wrong status), rejection (wrong owner), not found.

### References

- [Source: `_bmad-output/planning-artifacts/epics.md` — Story 4.4 lines 985-1002]
- [Source: `_bmad-output/planning-artifacts/architecture.md` — API conventions line 414, DB schema lines 252-275, OrderStatus type line 176-178]
- [Source: `_bmad-output/planning-artifacts/ux-design-specification.md` — Button Hierarchy, Confirmation Pattern line 995, OrderStatusTracker lines 824-833]
- [Source: `hamama-monorepo/backend/api/src/modules/orders/orders.controller.ts`]
- [Source: `hamama-monorepo/backend/api/src/modules/orders/orders.service.ts`]
- [Source: `hamama-monorepo/apps/customer/app/(home)/order/[id].tsx`]
- [Source: `hamama-monorepo/packages/shared-types/src/order.types.ts`]
- [Source: `hamama-monorepo/packages/api-client/src/index.ts` — `postAuthenticated` helper, line ~40]

## Dev Agent Record

### Agent Model Used

claude-sonnet-4-5 (vscode-automation-expert mode)

### Debug Log References

### Completion Notes List

### File List
