# Story 5.5: One-Tap Inventory Management (Out-of-Stock Hide)

Status: done

## Story

As a merchant,
I want to hide a product that I have run out of with a single tap,
So that customers never see or order items I cannot fulfill.

## Acceptance Criteria

1. **[One-tap hide]** Given a merchant viewing their product list, when they tap the availability toggle next to an in-stock product, then `is_available` is set to `false` immediately with no confirmation dialog.

2. **[Customer visibility removal]** Given a product becomes unavailable, when customers search or browse categories, then the product disappears from customer search results and category browsing within 5 seconds.

3. **[One-tap restore]** Given a hidden product is restocked, when the merchant taps the toggle again, then `is_available` is set to `true` and the product can reappear in customer results within 5 seconds.

4. **[Default availability]** Given a product is first added to a merchant catalog, when it is saved, then `is_available` defaults to `true`.

5. **[Simple merchant UX]** Given the merchant has limited digital literacy, when they use inventory management, then the UI requires no free-text entry and uses Arabic labels with accessible touch targets.

## Tasks / Subtasks

- [ ] Task 1 - Shared inventory types (AC: 1, 3, 4)
  - [ ] Add/update product availability request and response types in `packages/shared-types/src/product.types.ts`.
  - [ ] Export types from `packages/shared-types/src/index.ts`.

- [ ] Task 2 - Backend availability endpoint (AC: 1, 3, 4)
  - [ ] Add `PATCH /api/v1/merchant/products/:id/availability` or align with existing product controller conventions.
  - [ ] Protect the endpoint with `MerchantGuard` at controller level.
  - [ ] Validate that the product belongs to the requesting merchant.
  - [ ] Persist `is_available` changes and return `{ data: { productId, isAvailable } }`.
  - [ ] Ensure field-agent-created products default to available.

- [ ] Task 3 - Customer discovery filtering (AC: 2)
  - [ ] Update product search and category queries to exclude `is_available = false` products.
  - [ ] Add tests ensuring unavailable products are hidden from search, category, and popular product surfaces.

- [ ] Task 4 - Merchant product list UI (AC: 1, 3, 5)
  - [ ] Create merchant inventory screen under `apps/merchant/app/(home)/`.
  - [ ] Render product rows with name, price, optional photo, and a large Arabic availability toggle.
  - [ ] Optimistically update the toggle, then roll back with Arabic error copy if the backend rejects.

- [ ] Task 5 - Cache and refresh behavior (AC: 2, 3)
  - [ ] Invalidate product search/category caches after availability changes.
  - [ ] If Redis/cache is used by product services, clear affected neighborhood/product keys.
  - [ ] Ensure customer apps refresh within the 5-second expectation.

- [ ] Task 6 - Tests (AC: 1-5)
  - [ ] Add backend service/controller tests for ownership, hide, restore, and default availability.
  - [ ] Add customer product filtering tests.
  - [ ] Add merchant component tests for toggle labels, loading, rollback, and accessibility labels.

## Dev Notes

### Architecture Guardrails

- Do not add stock quantity management in this story; scope is binary visibility only.
- Use existing product module under `backend/api/src/modules/products/` unless ownership clearly belongs in the singular `merchant` module.
- Maintain API response wrapper and structured error shape.

### Existing Codebase Context

- Product search/category work exists under `backend/api/src/modules/products/` and customer app home/search/category screens.
- Merchant onboarding from Story 5.1 creates the initial product catalog; default availability must align with that flow.
- The actual backend module is `merchant/` singular in this repo, not `merchants/`.

### UX Requirements

- Merchant app core flows should be zero free-text and low cognitive load.
- All interactive icons need Arabic labels; no icon-only inventory controls.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 5.5]
- [Source: _bmad-output/planning-artifacts/ux-design-specification.md#Merchant App North Star Metric]
- [Source: _bmad-output/planning-artifacts/architecture.md#Feature-to-Architecture Mapping]

## Dev Agent Record

### Agent Model Used

GitHub Copilot

### Debug Log References

### Completion Notes List

- All shared types (`MerchantInventoryProduct`, `MerchantInventoryResponse`, `UpdateProductAvailabilityRequest`, `UpdateProductAvailabilityResponse`) present in `packages/shared-types/src/product.types.ts` and exported from index.
- Backend: `PATCH /merchant/products/:id/availability` in `MerchantProductsController` protected by `MerchantGuard`; ownership validated in `ProductsService`.
- Customer discovery (search, category, popular) filters `isAvailable: true` + `merchant.isActive: true` at repository level — no unavailable products can leak through.
- Merchant app: `inventory.tsx` screen, `InventoryProductRow.tsx` with optimistic toggle + rollback + Arabic error copy, `inventory-api.ts` REST client.
- Fixed `InventoryProductRow.spec.tsx` mock: added `inventoryToggleHint` function (was missing, causing 4 test failures).
- Tests: 34 backend (inventory service + search + category + repository) + 4 frontend (InventoryProductRow) = 38 tests, all passing.

### File List

- `packages/shared-types/src/product.types.ts` — `MerchantInventoryProduct`, `MerchantInventoryResponse`, `UpdateProductAvailabilityRequest`, `UpdateProductAvailabilityResponse`
- `packages/shared-types/src/index.ts` — exports updated
- `backend/api/src/modules/products/merchant-products.controller.ts` — `GET /merchant/products` + `PATCH /merchant/products/:id/availability`
- `backend/api/src/modules/products/products.service.ts` — `getMerchantInventory`, `updateMerchantProductAvailability`
- `backend/api/src/modules/products/products.repository.ts` — `findMerchantInventory`, `findProductOwner`, `updateProductAvailability`; search/category/popular all filter `isAvailable: true`
- `backend/api/src/modules/products/dto/update-product-availability.dto.ts` — `UpdateProductAvailabilityDto`
- `backend/api/src/modules/products/products.module.ts` — registers `MerchantProductsController`
- `backend/api/src/modules/products/__tests__/products-inventory.service.spec.ts` — 5 service tests
- `apps/merchant/app/(home)/inventory.tsx` — inventory management screen
- `apps/merchant/components/InventoryProductRow.tsx` — product row with optimistic toggle
- `apps/merchant/lib/inventory-api.ts` — `fetchMerchantInventory`, `updateProductAvailability`
- `apps/merchant/__tests__/InventoryProductRow.spec.tsx` — 4 component tests (fixed: added `inventoryToggleHint` to mock)
