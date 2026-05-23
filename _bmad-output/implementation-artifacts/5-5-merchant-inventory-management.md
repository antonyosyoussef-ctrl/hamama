# Story 5.5: Merchant Inventory Management

Status: done

## Story

As a merchant,
I want to quickly toggle product availability on-the-fly,
so that customers never see or order items I'm currently out of stock on.

## Acceptance Criteria

**AC1 — Inventory Screen:**
- Given an authenticated merchant
- When they navigate to the inventory screen
- Then they see a list of all their products with name, category, price, and an availability switch
- And unavailable products appear at the bottom of the list

**AC2 — One-Tap Availability Toggle:**
- Given a merchant viewing their inventory
- When they tap the toggle on a product row
- Then the switch flips immediately (optimistic update)
- And a PATCH request is sent to update the backend
- And if the request fails the switch reverts and an Arabic error message is shown

**AC3 — Access from Order Screens:**
- Given a merchant is viewing their active orders
- When they tap the "Inventory" shortcut at the top of the screen
- Then they are navigated to the inventory management screen

**AC4 — Customer-Facing Filtering:**
- Given a product with `isAvailable = false`
- When a customer browses popular products, searches, or browses by category
- Then that product does not appear in results
- And within 5 seconds of a merchant toggling availability the customer's view reflects the change

**AC5 — Ownership Verification:**
- Given a merchant attempts to toggle availability on a product belonging to a different merchant
- When the PATCH request is processed
- Then HTTP 403 Forbidden is returned

## Tasks / Subtasks

- [x] **Task 1: Shared types** (AC: 1, 2)
  - [x] Add `MerchantInventoryProduct`, `MerchantInventoryResponse`, `UpdateProductAvailabilityRequest`, `UpdateProductAvailabilityResponse` to `packages/shared-types/src/product.types.ts`
  - [x] Export all four from `packages/shared-types/src/index.ts`

- [x] **Task 2: Backend — DTO + repository + service + controller** (AC: 1, 2, 4, 5)
  - [x] Create `backend/api/src/modules/products/dto/update-product-availability.dto.ts`
  - [x] Add `findMerchantByUserUid`, `findMerchantInventory`, `findProductOwner`, `updateProductAvailability` to `products.repository.ts`
  - [x] Add `getMerchantInventory`, `updateMerchantProductAvailability`, `private resolveMerchantId` to `products.service.ts`
  - [x] Create `merchant-products.controller.ts` with `GET /merchant/products` and `PATCH /merchant/products/:id/availability` under `MerchantGuard`
  - [x] Register controller in `products.module.ts`

- [x] **Task 3: Merchant app UI** (AC: 1, 2, 3)
  - [x] Create `apps/merchant/lib/inventory-api.ts` with `fetchMerchantInventory` and `updateProductAvailability`
  - [x] Create `apps/merchant/components/InventoryProductRow.tsx` with optimistic toggle + Arabic rollback error
  - [x] Create `apps/merchant/app/(home)/inventory.tsx` screen with pull-to-refresh
  - [x] Register `inventory` route in `apps/merchant/app/(home)/_layout.tsx`
  - [x] Create `apps/merchant/components/InventoryShortcut.tsx` quick-access button
  - [x] Add `InventoryShortcut` to `new-orders.tsx` and `ready-orders.tsx` ListHeaderComponent

- [x] **Task 4: Customer cache refresh** (AC: 4)
  - [x] Add `PRODUCT_VISIBILITY_REFRESH_MS = 5_000` constant to `apps/customer/constants/query-keys.ts`
  - [x] Apply `staleTime` and `refetchInterval` of 5 s to popular products query in `apps/customer/app/(home)/index.tsx`
  - [x] Apply same in `apps/customer/hooks/useProductSearch.ts`
  - [x] Apply same in `apps/customer/hooks/useCategoryProducts.ts`

- [x] **Task 5: Tests** (AC: 1, 2, 5)
  - [x] Create `backend/api/src/modules/products/__tests__/products-inventory.service.spec.ts` — 6 unit tests covering list, hide, restore, ownership rejection, product not found, merchant not found
  - [x] Create `backend/api/src/modules/products/__tests__/products.repository.spec.ts` — 5 tests verifying `isAvailable` filtering on customer-facing queries
  - [x] Create `apps/merchant/__tests__/InventoryProductRow.spec.tsx` — 4 component tests covering render, optimistic hide, optimistic restore, rollback with Arabic error

## Dev Notes

### Architecture

The inventory feature follows the same patterns established in merchant orders (Story 4-x):

- **Auth**: `MerchantGuard` validates Firebase ID token; `req.user.uid` is the Firebase UID.
- **Merchant resolution**: `resolveMerchantId(userUid)` calls `merchant.findFirst({ where: { user: { id: userUid } } })` — same pattern as `MerchantOrdersService`.
- **Ownership check**: Before updating, `findProductOwner(productId)` fetches only `{ merchantId }`. If it doesn't match the resolved `merchantId`, `ForbiddenException` is thrown.
- **No DB migration needed**: `isAvailable` column already exists on the `Product` model in Prisma schema.
- **Sort order**: Inventory returned as `[{ isAvailable: desc }, { updatedAt: desc }]` so available products appear first.

### API Contract

```
GET  /api/v1/merchant/products
     Authorization: Bearer <Firebase ID token>
     → 200 { data: MerchantInventoryResponse }

PATCH /api/v1/merchant/products/:id/availability
     Authorization: Bearer <Firebase ID token>
     Body: { "isAvailable": boolean }
     → 200 { data: UpdateProductAvailabilityResponse }
     → 403 if product belongs to a different merchant
     → 404 if merchant profile not found
```

### Files Changed

| File | Change |
|------|--------|
| `packages/shared-types/src/product.types.ts` | Added 4 new exported interfaces |
| `packages/shared-types/src/index.ts` | Updated product barrel export |
| `backend/api/src/modules/products/dto/update-product-availability.dto.ts` | **NEW** |
| `backend/api/src/modules/products/merchant-products.controller.ts` | **NEW** |
| `backend/api/src/modules/products/products.module.ts` | Registered new controller |
| `backend/api/src/modules/products/products.service.ts` | Added 3 methods |
| `backend/api/src/modules/products/products.repository.ts` | Added 4 methods |
| `backend/api/src/modules/products/__tests__/products-inventory.service.spec.ts` | **NEW** |
| `backend/api/src/modules/products/__tests__/products.repository.spec.ts` | **NEW** |
| `apps/merchant/lib/inventory-api.ts` | **NEW** |
| `apps/merchant/components/InventoryProductRow.tsx` | **NEW** |
| `apps/merchant/components/InventoryShortcut.tsx` | **NEW** |
| `apps/merchant/app/(home)/inventory.tsx` | **NEW** |
| `apps/merchant/app/(home)/_layout.tsx` | Added inventory screen to stack |
| `apps/merchant/app/(home)/orders/new-orders.tsx` | Added InventoryShortcut |
| `apps/merchant/app/(home)/orders/ready-orders.tsx` | Added InventoryShortcut |
| `apps/merchant/__tests__/InventoryProductRow.spec.tsx` | **NEW** |
| `apps/customer/constants/query-keys.ts` | Added `PRODUCT_VISIBILITY_REFRESH_MS` |
| `apps/customer/app/(home)/index.tsx` | Added staleTime + refetchInterval |
| `apps/customer/hooks/useProductSearch.ts` | Updated staleTime + refetchInterval |
| `apps/customer/hooks/useCategoryProducts.ts` | Updated staleTime + refetchInterval |

### Optimistic UI

`InventoryProductRow` flips local state immediately on tap and calls the `onToggle` prop which sends the PATCH. If the promise rejects, the local state is reverted to the previous value and an Arabic inline error is displayed:

> `'مش قادر نحدّث حالة المنتج — جرّب تاني'`

Accessibility attributes: `accessibilityRole="switch"`, `accessibilityState={{ checked, busy, disabled }}`.

### TypeScript Note

The merchant app's `node_modules/@hamama/shared-types` resolves to the source directory via workspace symlink. To avoid potential stale-cache TypeScript errors, `inventory.tsx` derives its product type locally:

```typescript
type MerchantInventoryProduct =
  Awaited<ReturnType<typeof fetchMerchantInventory>>['products'][number];
```
