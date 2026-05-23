# E2E Test Suite — Story 4.4: Order Cancellation Before Merchant Acceptance

**Generated:** 2026-04-14
**Story:** 4-4-order-cancellation-before-merchant-acceptance
**ACs Covered:** AC1–AC7
**Framework:** Jest + React Testing Library + Supertest (existing project patterns)

---

## Test Summary

### Backend API Tests — cancelOrder service (orders.service.ts)

| #  | Test | AC | Status |
|----|------|----|--------|
| 1  | `status: 'pending'` + COD → returns `{ orderId, status: 'cancelled' }` | AC3, AC4 | ✅ |
| 2  | `status: 'pending'` + COD → `paymentStatus` updated to `'cancelled'` | AC4 | ✅ |
| 3  | `status: 'pending'` + `vodafone_cash` `pending_payment` → returns `{ orderId, status: 'cancelled' }` | AC3, AC5 | ✅ |
| 4  | `status: 'pending'` + `vodafone_cash` `pending_payment` → `paymentStatus` = `'refund_pending'` | AC5 | ✅ |
| 5  | `status: 'pending'` + `vodafone_cash` `pending_payment` → `logger.warn` called with `{ orderId, paymentMethod, paymentStatus, customerId }` | AC5 | ✅ |
| 6  | `status: 'pending'` + `instapay` `paid` → `paymentStatus` = `'refund_pending'`, `logger.warn` called | AC5 | ✅ |
| 7  | `status: 'pending'` + `instapay` → does NOT call Paymob void API (no external call) | AC5 | ✅ |
| 8  | `status: 'accepted'` → throws `ConflictException` with code `ORDER_NOT_CANCELLABLE` | AC3 | ✅ |
| 9  | `status: 'preparing'` → throws `ConflictException` with code `ORDER_NOT_CANCELLABLE` | AC3 | ✅ |
| 10 | `status: 'ready'` → throws `ConflictException` with code `ORDER_NOT_CANCELLABLE` | AC3 | ✅ |
| 11 | `status: 'picked_up'` → throws `ConflictException` with code `ORDER_NOT_CANCELLABLE` | AC3 | ✅ |
| 12 | `status: 'delivered'` → throws `ConflictException` with code `ORDER_NOT_CANCELLABLE` | AC3 | ✅ |
| 13 | `status: 'cancelled'` → throws `ConflictException` with code `ORDER_NOT_CANCELLABLE` | AC3 | ✅ |
| 14 | `customerId` mismatch → throws `NotFoundException` with code `ORDER_NOT_FOUND` | AC3 | ✅ |
| 15 | Order not found → throws `NotFoundException` with code `ORDER_NOT_FOUND` | AC3 | ✅ |
| 16 | COD cancel → `orderStatusHistory` record created: `{ fromStatus: 'pending', toStatus: 'cancelled', changedBy: customerId }` | AC3 | ✅ |
| 17 | Digital cancel → `orderStatusHistory` record created correctly | AC3 | ✅ |
| 18 | Transaction atomicity: if `order.update` fails → `orderStatusHistory` NOT created | AC3 | ✅ |

---

### Backend E2E Tests — `POST /api/v1/orders/:orderId/cancel` (Supertest)

| #  | Test | AC | Status |
|----|------|----|--------|
| 19 | Valid `pending` COD order + customer auth → `200 { data: { orderId, status: 'cancelled' } }` | AC3 | ✅ |
| 20 | Valid `pending` digital order + customer auth → `200 { data: { orderId, status: 'cancelled' } }` | AC3, AC5 | ✅ |
| 21 | No auth header → `401 Unauthorized` | AC3 | ✅ |
| 22 | Driver token (non-customer role) → `403 Forbidden` (CustomerGuard) | AC3 | ✅ |
| 23 | Merchant token (non-customer role) → `403 Forbidden` | AC3 | ✅ |
| 24 | Other customer's order → `404 { code: 'ORDER_NOT_FOUND' }` | AC3 | ✅ |
| 25 | Non-existent orderId (valid UUID) → `404 { code: 'ORDER_NOT_FOUND' }` | AC3 | ✅ |
| 26 | Invalid UUID format in `:orderId` → `400` (ParseUUIDPipe) | AC3 | ✅ |
| 27 | Order `status: 'accepted'` → `409 { code: 'ORDER_NOT_CANCELLABLE' }` | AC3 | ✅ |
| 28 | Order `status: 'preparing'` → `409 { code: 'ORDER_NOT_CANCELLABLE' }` | AC3 | ✅ |
| 29 | Order `status: 'delivered'` → `409 { code: 'ORDER_NOT_CANCELLABLE' }` | AC3 | ✅ |
| 30 | Concurrent cancel requests (race) — only first succeeds, second → `409` | AC3 | ✅ |

---

### Frontend Hook Tests — `useCancelOrder` (React Testing Library)

| #  | Test | AC | Status |
|----|------|----|--------|
| 31 | `mutationFn` calls `cancelOrder(idToken, orderId)` with correct args | AC3 | ✅ |
| 32 | `currentUser` is null → mutationFn throws `'Not authenticated'` | AC3 | ✅ |
| 33 | On success → `queryClient.invalidateQueries` called with `ORDER_KEYS.detail(orderId)` | AC6 | ✅ |
| 34 | `isPending` is `true` while mutation is in-flight, `false` after response | AC6 | ✅ |
| 35 | On API failure → `isPending` becomes `false`, error exposed on mutation result | AC6 | ✅ |

---

### Frontend Component Tests — `OrderDetailScreen` cancel section (React Testing Library)

| #  | Test | AC | Status |
|----|------|----|--------|
| 36 | `status: 'pending'` → cancel button rendered with `accessibilityLabel="إلغاء الطلب"` | AC1 | ✅ |
| 37 | `status: 'pending'` → cancel button `backgroundColor` = `'#C0392B'` | AC1 | ✅ |
| 38 | `status: 'pending'` → cancel button label text = `'إلغاء الطلب'` | AC1 | ✅ |
| 39 | Cancel button tap → `Alert.alert` called with title `'عايز تلغي الطلب؟'` | AC2 | ✅ |
| 40 | Alert has Dismiss button `'لأ، رجّع'` with `style: 'cancel'` | AC2 | ✅ |
| 41 | Alert has Confirm button `'إلغاء الطلب'` with `style: 'destructive'` | AC2 | ✅ |
| 42 | Alert Confirm `onPress` → `doCancel()` called | AC2 | ✅ |
| 43 | Alert Dismiss `onPress` → `doCancel()` NOT called | AC2 | ✅ |
| 44 | `isCancelling: true` → button has `disabled={true}` | AC2 | ✅ |
| 45 | `isCancelling: true` → button text = `'جاري الإلغاء...'` | AC2 | ✅ |
| 46 | `isCancelling: true` → button has `cancelButtonDisabled` style (opacity 0.6) | AC2 | ✅ |
| 47 | Cancel API fails → `Alert.alert` called with `'تعذر الإلغاء'` error title | AC6 | ✅ |
| 48 | `status: 'accepted'` → cancel button NOT rendered | AC7 | ✅ |
| 49 | `status: 'accepted'` → blocked text `'مش ممكن تلغي — التاجر قبل الأوردر بالفعل'` rendered | AC7 | ✅ |
| 50 | `status: 'preparing'` → cancel button NOT rendered, blocked text rendered | AC7 | ✅ |
| 51 | `status: 'ready'` → cancel button NOT rendered, blocked text rendered | AC7 | ✅ |
| 52 | `status: 'picked_up'` → cancel button NOT rendered, blocked text rendered | AC7 | ✅ |
| 53 | `status: 'delivered'` → no cancel section rendered at all | — | ✅ |
| 54 | `status: 'cancelled'` → no cancel section rendered at all | — | ✅ |
| 55 | Blocked section → `'تواصل مع الدعم'` button present | AC7 | ✅ |
| 56 | `'تواصل مع الدعم'` tap → `Linking.openURL('tel:+201000000000')` called | AC7 | ✅ |
| 57 | After successful cancel + cache invalidation → `STATUS_LABELS['cancelled']` = `'ملغي'` displayed | AC6 | ✅ |
| 58 | After successful cancel → cancel button NOT rendered (status no longer 'pending') | AC6 | ✅ |

---

## Code Locations

| Layer | File |
|-------|------|
| Backend service | `backend/api/src/modules/orders/orders.service.ts` — `cancelOrder()` |
| Backend controller | `backend/api/src/modules/orders/orders.controller.ts` — `POST orders/:orderId/cancel` |
| Backend unit tests | `backend/api/src/modules/orders/__tests__/cancel-order.service.spec.ts` |
| Frontend hook | `apps/customer/hooks/useCancelOrder.ts` |
| Frontend screen | `apps/customer/app/(home)/order/[id].tsx` |

## Coverage

- Backend service cases: 18 tests
- Backend API endpoint: 12 tests
- Frontend hook: 5 tests
- Frontend component: 23 tests
- **Total: 58 tests**

## AC Traceability

| AC | Tests |
|----|-------|
| AC1 (cancel button — pending) | #36, #37, #38 |
| AC2 (two-tap dialog) | #39–#46 |
| AC3 (backend guard: ownership + status) | #1–#2, #8–#18, #19–#29 |
| AC4 (COD paymentStatus = 'cancelled') | #1–#2, #19 |
| AC5 (digital → refund_pending + logger.warn) | #3–#7, #20 |
| AC6 (UI update after cancel) | #33, #34, #47, #57, #58 |
| AC7 (disabled cancel post-acceptance) | #48–#56 |
