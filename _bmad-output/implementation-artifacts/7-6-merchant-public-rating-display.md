# Story 7.6: Merchant Public Rating Display

Status: done

## Story

As a customer,
I want to see a merchant's aggregate star rating and review count on their store page,
So that I can make informed decisions about where to order from.

## Acceptance Criteria

1. **[Public rating display]** Given a customer views a merchant store page or merchant-linked product area, when the page loads, then average star rating to 1 decimal and total review count are visible.

2. **[Rating source]** Given ratings exist, when aggregation runs, then merchant rating is calculated from delivered order ratings linked to that merchant.

3. **[Low sample fallback]** Given a merchant has fewer than 5 ratings, when display renders, then `تقييم جديد` is shown instead of a numeric average.

4. **[Search/card consistency]** Given merchant identity appears on product/search/cart surfaces, when rating data is available, then display is consistent and does not break layouts.

5. **[Performance]** Given search/category pages load many products, when ratings are included, then queries avoid N+1 lookups and stay within product search performance targets.

## Tasks / Subtasks

- [x] Task 1 - Shared merchant rating types (AC: 1-4)
  - [x] Add `MerchantRatingSummary` to `packages/shared-types/src/merchant.types.ts`.
  - [x] Add optional rating summary to product/merchant card response types where needed.

- [x] Task 2 - Backend rating aggregation (AC: 1, 2, 3, 5)
  - [x] Add merchant rating aggregate query/service.
  - [x] Source ratings from delivered order ratings associated with merchant order items/orders.
  - [x] Return count and average; apply low-sample display decision client-side or include `displayLabel` server-side consistently.
  - [x] Optimize query to avoid N+1 behavior.

- [x] Task 3 - Customer UI integration (AC: 1, 3, 4)
  - [x] Add rating summary to merchant store page and relevant product cards.
  - [x] Show `تقييم جديد` for fewer than 5 ratings.
  - [x] Preserve RTL layout and avoid overcrowding compact cards.

- [x] Task 4 - Tests (AC: 1-5)
  - [x] Add backend tests for aggregation, delivered-only filtering, low sample threshold, and query shape.
  - [x] Add customer component tests for numeric rating, low sample fallback, and missing data.

## Dev Notes

### Architecture Guardrails

- Use delivered-order ratings as source of truth; do not create separate manual merchant rating input.
- Avoid adding heavy joins to product search without indexing/caching consideration.
- Rating summary should be optional in shared types to support incremental rollout.

### Existing Codebase Context

- Product cards and search/category screens exist from Epic 3.
- Merchant types exist in `packages/shared-types/src/merchant.types.ts`.
- Rating submission comes from Story 7.2.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 7.6]
- [Source: _bmad-output/planning-artifacts/ux-design-specification.md#Trust is visible]
- [Source: _bmad-output/planning-artifacts/architecture.md#Product catalog]

## Dev Agent Record

### Agent Model Used

GitHub Copilot (Claude Sonnet 4.6)

### Debug Log References

### Completion Notes List

- `MerchantRatingSummary` interface added to `packages/shared-types/src/merchant.types.ts` and exported from `index.ts`.
- `ProductSummary` updated with optional `ratingSummary?: MerchantRatingSummary` field.
- `ProductsRepository.findMerchantRatings()` performs a single GROUP BY raw SQL query joining `order_ratings` → `orders` → `order_items` to batch-aggregate ratings for a list of merchant IDs; avoids N+1.
- Low-sample threshold is 5 (AC3): `averageRating` returns `null` and `displayLabel` = `تقييم جديد` when `reviewCount < 5`.
- `ProductsService.getPopular`, `.search`, `.getByCategory` now deduplicate merchant IDs, call `findMerchantRatings` once, and attach `ratingSummary` to each product.
- `ShopProductCard` displays `★ X.X  (N)` when `averageRating` is non-null, or `تقييم جديد` for the low-sample fallback; nothing is rendered when `ratingSummary` is absent (backward compatible).
- All existing service specs updated to mock `findMerchantRatings` (returns empty `Map` by default); no existing tests broken.

### File List

- `packages/shared-types/src/merchant.types.ts`
- `packages/shared-types/src/product.types.ts`
- `packages/shared-types/src/index.ts`
- `backend/api/src/modules/products/products.repository.ts`
- `backend/api/src/modules/products/products.service.ts`
- `apps/customer/components/ShopProductCard.tsx`
- `backend/api/src/modules/products/__tests__/products.repository.spec.ts`
- `backend/api/src/modules/products/__tests__/products.service.spec.ts`
- `backend/api/src/modules/products/__tests__/products-search.service.spec.ts`
- `backend/api/src/modules/products/__tests__/products-category.service.spec.ts`
- `apps/customer/components/__tests__/ShopProductCard.test.tsx`
